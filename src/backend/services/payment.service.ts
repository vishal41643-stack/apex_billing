import QRCode from 'qrcode';
import { prisma } from '../config/database.js';
import { AppError } from '../middlewares/errorHandler.js';
import { PaymentMethod } from '../../shared/types.js';
import { Decimal } from '@prisma/client/runtime/library';

export interface PaymentTenderDto {
  paymentMethod: PaymentMethod;
  amount: number;
  transactionReference?: string; // UPI UTR or Card auth code
  notes?: string;
}

export interface SettleInvoiceDto {
  invoiceId: string;
  payments: PaymentTenderDto[];
  cashTendered?: number; // Total cash physically handed by customer
}

export class PaymentService {
  /**
   * Generates a dynamic UPI Intent string and high-resolution QR code (Data URL).
   * Schema: upi://pay?pa=<vpa>&pn=<name>&am=<amount>&tr=<ref>&tn=<note>&cu=INR
   */
  static async generateDynamicUPI(branchId: string, invoiceNumber: string, amount: number) {
    const vpaSetting = await prisma.systemSetting.findUnique({
      where: { branchId_settingKey: { branchId, settingKey: 'MERCHANT_UPI_VPA' } },
    });
    const nameSetting = await prisma.systemSetting.findUnique({
      where: { branchId_settingKey: { branchId, settingKey: 'MERCHANT_UPI_NAME' } },
    });

    const vpa = vpaSetting?.settingValue || 'royalspice@upi';
    const name = nameSetting?.settingValue || 'Royal Spice Resto';
    const formattedAmount = amount.toFixed(2);

    const upiUrl = `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(name)}&am=${formattedAmount}&tr=${encodeURIComponent(invoiceNumber)}&tn=Bill%20${encodeURIComponent(invoiceNumber)}&cu=INR`;

    const qrCodeDataUrl = await QRCode.toDataURL(upiUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 300,
    });

    return {
      upiUrl,
      qrCodeDataUrl,
      amount: formattedAmount,
      invoiceNumber,
    };
  }

  /**
   * Settles an invoice with single or split tender payments in an ACID transaction.
   */
  static async settleInvoice(params: {
    branchId: string;
    terminalId: string;
    cashierUserId: string;
    dto: SettleInvoiceDto;
  }) {
    const { branchId, terminalId, cashierUserId, dto } = params;

    const invoice = await prisma.invoice.findUnique({
      where: { id: dto.invoiceId },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    if (invoice.status === 'PAID') {
      throw new AppError('Invoice is already fully paid', 400);
    }

    if (invoice.status === 'CANCELLED') {
      throw new AppError('Cannot settle a cancelled invoice', 400);
    }

    const currentBalance = Number(invoice.balanceAmount);
    const totalPaymentAmount = dto.payments.reduce((acc, p) => acc + p.amount, 0);

    if (totalPaymentAmount <= 0) {
      throw new AppError('Total payment amount must be greater than zero', 400);
    }

    if (totalPaymentAmount > currentBalance) {
      throw new AppError(`Total payment (₹${totalPaymentAmount}) cannot exceed invoice balance (₹${currentBalance})`, 400);
    }

    return prisma.$transaction(async (tx) => {
      // Find open cash shift for cashier
      const openShift = await tx.cashShift.findFirst({
        where: { cashierUserId, status: 'OPEN' },
      });

      let totalCashAdded = 0;
      let totalUpiAdded = 0;
      let totalCardAdded = 0;

      for (const tender of dto.payments) {
        // Record payment
        const payment = await tx.payment.create({
          data: {
            branchId,
            cashierUserId,
            paymentMethod: tender.paymentMethod,
            amount: new Decimal(tender.amount),
            status: 'SUCCESS',
            transactionReference: tender.transactionReference,
            notes: tender.notes,
          },
        });

        // Record allocation
        await tx.invoicePaymentAllocation.create({
          data: {
            invoiceId: invoice.id,
            paymentId: payment.id,
            amount: new Decimal(tender.amount),
          },
        });

        // Track shift accumulations
        if (tender.paymentMethod === 'CASH') totalCashAdded += tender.amount;
        if (tender.paymentMethod === 'UPI') totalUpiAdded += tender.amount;
        if (tender.paymentMethod === 'CARD') totalCardAdded += tender.amount;
      }

      const newPaidAmount = Number(invoice.paidAmount) + totalPaymentAmount;
      const newBalance = Number(invoice.finalTotalAmount) - newPaidAmount;
      const newStatus = newBalance <= 0.001 ? 'PAID' : 'PARTIALLY_PAID';

      // Update invoice financial balances
      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: new Decimal(newPaidAmount),
          balanceAmount: new Decimal(Math.max(0, newBalance)),
          status: newStatus,
          cashShiftId: openShift ? openShift.id : invoice.cashShiftId,
        },
      });

      // Update cash shift aggregates if open shift exists
      if (openShift) {
        await tx.cashShift.update({
          where: { id: openShift.id },
          data: {
            totalCashSales: { increment: new Decimal(totalCashAdded) },
            totalUpiSales: { increment: new Decimal(totalUpiAdded) },
            totalCardSales: { increment: new Decimal(totalCardAdded) },
            expectedCashAmount: { increment: new Decimal(totalCashAdded) },
          },
        });
      }

      // If customer is attached, update lifetime spent
      if (invoice.customerId) {
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: {
            totalSpent: { increment: new Decimal(totalPaymentAmount) },
            totalOrders: { increment: newStatus === 'PAID' ? 1 : 0 },
          },
        });
      }

      // Calculate cash change return if cash physically tendered
      let changeDue = 0;
      if (dto.cashTendered && dto.cashTendered > totalCashAdded) {
        changeDue = Number((dto.cashTendered - totalCashAdded).toFixed(2));
      }

      // Audit log
      await tx.auditLog.create({
        data: {
          branchId,
          userId: cashierUserId,
          terminalId,
          action: 'PAYMENT_COLLECTED',
          resourceType: 'INVOICE',
          resourceId: invoice.id,
          afterStateJson: JSON.stringify({
            invoiceNumber: invoice.invoiceNumber,
            paid: totalPaymentAmount,
            status: newStatus,
          }),
        },
      });

      return {
        invoice: updatedInvoice,
        settledAmount: totalPaymentAmount,
        changeDue,
        isFullyPaid: newStatus === 'PAID',
      };
    });
  }

  /**
   * Processes a refund against a payment with supervisor approval.
   */
  static async refundPayment(params: {
    paymentId: string;
    branchId: string;
    userId: string;
    refundAmount: number;
    reason: string;
    supervisorOverrideToken: string;
  }) {
    const { paymentId, branchId, userId, refundAmount, reason, supervisorOverrideToken } = params;

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { allocations: true },
    });

    if (!payment) {
      throw new AppError('Payment record not found', 404);
    }

    if (refundAmount <= 0 || refundAmount > Number(payment.amount)) {
      throw new AppError(`Refund amount must be between ₹1 and ₹${payment.amount}`, 400);
    }

    // Validate supervisor override
    const override = await prisma.supervisorOverride.findUnique({
      where: { overrideToken: supervisorOverrideToken },
    });

    if (!override || override.isUsed) {
      throw new AppError('Valid supervisor authorization required to issue refunds', 403);
    }

    return prisma.$transaction(async (tx) => {
      const invoiceId = payment.allocations[0]?.invoiceId;
      if (!invoiceId) {
        throw new AppError('No associated invoice found for this payment', 400);
      }

      const refundRecord = await tx.refundRecord.create({
        data: {
          paymentId,
          invoiceId,
          amount: new Decimal(refundAmount),
          reason,
          approvedByUserId: override.approvedByUserId,
          processedByUserId: userId,
        },
      });

      // Update payment status
      await tx.payment.update({
        where: { id: paymentId },
        data: { status: 'REFUNDED' },
      });

      // Reopen invoice balance
      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          paidAmount: { decrement: new Decimal(refundAmount) },
          balanceAmount: { increment: new Decimal(refundAmount) },
          status: 'PARTIALLY_PAID',
        },
      });

      // Mark override as used
      await tx.supervisorOverride.update({
        where: { id: override.id },
        data: { isUsed: true, usedAt: new Date() },
      });

      // Record audit
      await tx.auditLog.create({
        data: {
          branchId,
          userId,
          action: 'PAYMENT_REFUNDED',
          resourceType: 'PAYMENT',
          resourceId: paymentId,
          reason,
          supervisorUserId: override.approvedByUserId,
        },
      });

      return refundRecord;
    });
  }
}
