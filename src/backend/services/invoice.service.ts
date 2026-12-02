import { prisma } from '../config/database.js';
import { AppError } from '../middlewares/errorHandler.js';
import { calculateInvoice, roundTo2 } from '../../shared/gst.js';
import { OrderType, DiscountType, InvoiceStatus } from '../../shared/types.js';
import { Decimal } from '@prisma/client/runtime/library';

export interface CreateInvoiceDto {
  orderType: OrderType;
  tableOrTokenLabel?: string;
  customerId?: string;
  customerPhone?: string;
  customerName?: string;
  items: {
    menuItemId?: string;
    itemName: string;
    variantName?: string;
    hsnCode?: string;
    quantity: number;
    unitPrice: number;
    discountAmount?: number;
    taxRate: number;
    notes?: string;
  }[];
  billDiscountType?: DiscountType;
  billDiscountValue?: number;
  serviceChargePercent?: number;
  isInterState?: boolean;
  notes?: string;
  supervisorOverrideToken?: string;
}

export class InvoiceService {
  /**
   * Generates next sequential invoice number safely with pessimistic locking.
   * Format: INV-2026-000001
   */
  static async getNextInvoiceNumber(tx: any, branchId: string, financialYear: string): Promise<string> {
    // Acquire row-level lock on sequence record
    const sequences = await tx.$queryRawUnsafe<any[]>(
      `SELECT id, last_number, prefix FROM invoice_sequences 
       WHERE branch_id = $1 AND financial_year = $2 AND prefix = 'INV' 
       FOR UPDATE`,
      branchId,
      financialYear
    );

    let nextNum = 1;
    let seqId = '';

    if (sequences && sequences.length > 0) {
      seqId = sequences[0].id;
      nextNum = Number(sequences[0].last_number) + 1;
      await tx.invoiceSequence.update({
        where: { id: seqId },
        data: { lastNumber: nextNum },
      });
    } else {
      const createdSeq = await tx.invoiceSequence.create({
        data: {
          branchId,
          financialYear,
          prefix: 'INV',
          lastNumber: 1,
        },
      });
      nextNum = 1;
    }

    const paddedNumber = String(nextNum).padStart(6, '0');
    return `INV-${financialYear}-${paddedNumber}`;
  }

  /**
   * Creates and commits a new invoice in an ACID transaction.
   */
  static async createInvoice(params: {
    branchId: string;
    terminalId: string;
    cashierUserId: string;
    cashShiftId?: string;
    dto: CreateInvoiceDto;
  }) {
    const { branchId, terminalId, cashierUserId, cashShiftId, dto } = params;

    if (!dto.items || dto.items.length === 0) {
      throw new AppError('Cannot generate an invoice with no items', 400);
    }

    // Check discount threshold
    const hasDiscount = (dto.billDiscountValue && dto.billDiscountValue > 0) || dto.items.some((i) => i.discountAmount && i.discountAmount > 0);
    if (hasDiscount && dto.billDiscountType === 'PERCENT' && dto.billDiscountValue && dto.billDiscountValue > 15) {
      if (!dto.supervisorOverrideToken) {
        throw new AppError('Discounts exceeding 15% require supervisor approval', 403, { code: 'SUPERVISOR_OVERRIDE_REQUIRED' });
      }
    }

    // Determine Financial Year (e.g. 2026-2027)
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12
    const financialYear = currentMonth >= 4 ? `${currentYear}-${currentYear + 1}` : `${currentYear - 1}-${currentYear}`;

    // Perform GST & financial calculations
    const calc = calculateInvoice({
      items: dto.items,
      isInterState: dto.isInterState,
      billDiscountType: dto.billDiscountType,
      billDiscountValue: dto.billDiscountValue,
      serviceChargePercent: dto.serviceChargePercent,
    });

    return prisma.$transaction(async (tx) => {
      // Find or create customer if phone is provided
      let customerId = dto.customerId;
      if (!customerId && dto.customerPhone) {
        const cleanPhone = dto.customerPhone.trim();
        let customer = await tx.customer.findUnique({
          where: { branchId_phone: { branchId, phone: cleanPhone } },
        });

        if (!customer) {
          customer = await tx.customer.create({
            data: {
              branchId,
              phone: cleanPhone,
              name: dto.customerName?.trim() || 'Guest Customer',
            },
          });
        }
        customerId = customer.id;
      }

      // Generate sequential invoice number with lock
      const invoiceNumber = await this.getNextInvoiceNumber(tx, branchId, financialYear);

      // Create invoice record
      const invoice = await tx.invoice.create({
        data: {
          branchId,
          terminalId,
          cashierUserId,
          customerId,
          cashShiftId,
          invoiceNumber,
          financialYear,
          orderType: dto.orderType,
          tableOrTokenLabel: dto.tableOrTokenLabel,
          subtotalAmount: new Decimal(calc.subtotalAmount),
          discountType: dto.billDiscountType,
          discountPercent: dto.billDiscountType === 'PERCENT' && dto.billDiscountValue ? new Decimal(dto.billDiscountValue) : null,
          discountAmount: new Decimal(calc.totalDiscountAmount),
          taxableAmount: new Decimal(calc.taxableAmount),
          cgstAmount: new Decimal(calc.totalCgst),
          sgstAmount: new Decimal(calc.totalSgst),
          igstAmount: new Decimal(calc.totalIgst),
          serviceChargeAmount: new Decimal(calc.serviceChargeAmount),
          roundOffAmount: new Decimal(calc.roundOffAmount),
          finalTotalAmount: new Decimal(calc.finalTotalAmount),
          paidAmount: new Decimal(0.0),
          balanceAmount: new Decimal(calc.finalTotalAmount),
          status: 'UNPAID',
          notes: dto.notes,
        },
      });

      // Insert line items
      for (const line of calc.lines) {
        const matchedInputItem = dto.items.find((i) => i.itemName === line.itemName);
        await tx.invoiceLineItem.create({
          data: {
            invoiceId: invoice.id,
            menuItemId: matchedInputItem?.menuItemId,
            itemNameSnapshot: line.itemName,
            variantNameSnapshot: line.variantName,
            hsnCodeSnapshot: line.hsnCode,
            quantity: new Decimal(line.quantity),
            unitPriceSnapshot: new Decimal(line.unitPrice),
            discountAmount: new Decimal(line.discountAmount),
            taxableAmount: new Decimal(line.taxableAmount),
            taxRateSnapshot: new Decimal(line.taxRate),
            cgstRate: new Decimal(line.cgstRate),
            cgstAmount: new Decimal(line.cgstAmount),
            sgstRate: new Decimal(line.sgstRate),
            sgstAmount: new Decimal(line.sgstAmount),
            igstRate: new Decimal(line.igstRate),
            igstAmount: new Decimal(line.igstAmount),
            lineTotal: new Decimal(line.lineTotal),
            notes: matchedInputItem?.notes,
          },
        });
      }

      // Insert tax breakdowns
      for (const tax of calc.taxBreakdowns) {
        await tx.invoiceTaxBreakdown.create({
          data: {
            invoiceId: invoice.id,
            taxRate: new Decimal(tax.taxRate),
            taxableAmount: new Decimal(tax.taxableAmount),
            cgstAmount: new Decimal(tax.cgstAmount),
            sgstAmount: new Decimal(tax.sgstAmount),
            igstAmount: new Decimal(tax.igstAmount),
            totalTaxAmount: new Decimal(tax.totalTax),
          },
        });
      }

      // Mark supervisor override as used if provided
      if (dto.supervisorOverrideToken) {
        await tx.supervisorOverride.updateMany({
          where: { overrideToken: dto.supervisorOverrideToken },
          data: { isUsed: true, usedAt: new Date() },
        });
      }

      // Record audit log
      await tx.auditLog.create({
        data: {
          branchId,
          userId: cashierUserId,
          terminalId,
          action: 'INVOICE_CREATED',
          resourceType: 'INVOICE',
          resourceId: invoice.id,
          afterStateJson: JSON.stringify({
            invoiceNumber: invoice.invoiceNumber,
            total: calc.finalTotalAmount,
            itemsCount: calc.lines.length,
          }),
        },
      });

      return this.getInvoiceById(invoice.id, tx);
    });
  }

  /**
   * Retrieves full details of an invoice.
   */
  static async getInvoiceById(id: string, client = prisma) {
    const invoice = await client.invoice.findUnique({
      where: { id },
      include: {
        lineItems: true,
        taxBreakdowns: true,
        allocations: {
          include: { payment: true },
        },
        customer: true,
        cashier: {
          select: { id: true, username: true, fullName: true },
        },
        terminal: {
          select: { id: true, terminalCode: true, terminalName: true },
        },
        branch: {
          select: {
            id: true,
            branchName: true,
            address: true,
            phone: true,
            gstinOverride: true,
            fssaiNumber: true,
            restaurant: {
              select: { tradeName: true, legalName: true, gstin: true, phone: true, address: true },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    return invoice;
  }

  /**
   * Cancels an invoice with supervisor authorization.
   */
  static async cancelInvoice(params: {
    invoiceId: string;
    branchId: string;
    userId: string;
    reason: string;
    supervisorOverrideToken: string;
  }) {
    const { invoiceId, branchId, userId, reason, supervisorOverrideToken } = params;

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    if (invoice.status === 'CANCELLED') {
      throw new AppError('Invoice is already cancelled', 400);
    }

    // Validate supervisor override token
    const override = await prisma.supervisorOverride.findUnique({
      where: { overrideToken: supervisorOverrideToken },
    });

    if (!override || override.isUsed) {
      throw new AppError('Valid supervisor authorization required to cancel an invoice', 403);
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelledReason: reason,
          cancelledByUserId: userId,
        },
      });

      await tx.supervisorOverride.update({
        where: { id: override.id },
        data: { isUsed: true, usedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          branchId,
          userId,
          action: 'INVOICE_CANCELLED',
          resourceType: 'INVOICE',
          resourceId: invoice.id,
          reason,
          supervisorUserId: override.approvedByUserId,
        },
      });

      return updated;
    });
  }

  /**
   * Holds an active cart so cashier can switch to another customer.
   */
  static async holdBill(params: {
    branchId: string;
    terminalId: string;
    cashierUserId: string;
    orderType: OrderType;
    tableOrTokenLabel?: string;
    customerPhone?: string;
    customerName?: string;
    cartDataJson: string;
  }) {
    return prisma.heldBill.create({
      data: params,
    });
  }

  /**
   * Retrieves all held bills for a terminal.
   */
  static async getHeldBills(branchId: string, terminalId: string) {
    return prisma.heldBill.findMany({
      where: { branchId, terminalId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Resumes and deletes a held bill.
   */
  static async resumeHeldBill(id: string) {
    const held = await prisma.heldBill.findUnique({ where: { id } });
    if (!held) {
      throw new AppError('Held bill not found or already resumed', 404);
    }
    await prisma.heldBill.delete({ where: { id } });
    return held;
  }

  /**
   * Lists invoices with pagination, status, and date filters.
   */
  static async listInvoices(params: {
    branchId: string;
    status?: InvoiceStatus;
    startDate?: Date;
    endDate?: Date;
    searchQuery?: string;
    page?: number;
    limit?: number;
  }) {
    const { branchId, status, startDate, endDate, searchQuery, page = 1, limit = 20 } = params;
    const skip = (page - 1) * limit;

    const where: any = { branchId };

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }

    if (searchQuery) {
      const q = searchQuery.trim();
      where.OR = [
        { invoiceNumber: { contains: q, mode: 'insensitive' } },
        { customer: { phone: { contains: q } } },
        { customer: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { phone: true, name: true } },
          cashier: { select: { fullName: true } },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    return {
      invoices,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
