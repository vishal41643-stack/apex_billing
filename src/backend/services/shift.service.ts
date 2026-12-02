import { prisma } from '../config/database.js';
import { AppError } from '../middlewares/errorHandler.js';
import { CashMovementType } from '../../shared/types.js';
import { Decimal } from '@prisma/client/runtime/library';

export class ShiftService {
  /**
   * Opens a new shift for the cashier.
   */
  static async openShift(params: {
    branchId: string;
    terminalId: string;
    cashierUserId: string;
    openingFloat: number;
  }) {
    const { branchId, terminalId, cashierUserId, openingFloat } = params;

    // Check if cashier already has an open shift
    const existing = await prisma.cashShift.findFirst({
      where: { cashierUserId, status: 'OPEN' },
    });

    if (existing) {
      throw new AppError('You already have an active open shift. Please close it first before opening a new one.', 400);
    }

    const shift = await prisma.cashShift.create({
      data: {
        branchId,
        terminalId,
        cashierUserId,
        openingFloat: new Decimal(openingFloat),
        expectedCashAmount: new Decimal(openingFloat),
        status: 'OPEN',
      },
      include: {
        cashier: { select: { fullName: true, username: true } },
        terminal: { select: { terminalCode: true } },
      },
    });

    return shift;
  }

  /**
   * Returns current active shift for user.
   */
  static async getCurrentShift(cashierUserId: string) {
    const shift = await prisma.cashShift.findFirst({
      where: { cashierUserId, status: 'OPEN' },
      include: {
        cashMovements: { orderBy: { createdAt: 'desc' } },
        terminal: { select: { terminalCode: true, terminalName: true } },
      },
    });

    return shift;
  }

  /**
   * Records mid-shift petty cash pay-in or pay-out.
   */
  static async recordCashMovement(params: {
    cashierUserId: string;
    type: CashMovementType;
    amount: number;
    reason: string;
  }) {
    const { cashierUserId, type, amount, reason } = params;

    const shift = await prisma.cashShift.findFirst({
      where: { cashierUserId, status: 'OPEN' },
    });

    if (!shift) {
      throw new AppError('No active open shift found to record cash movement', 400);
    }

    if (amount <= 0) {
      throw new AppError('Amount must be greater than zero', 400);
    }

    return prisma.$transaction(async (tx) => {
      const movement = await tx.cashMovement.create({
        data: {
          cashShiftId: shift.id,
          userId: cashierUserId,
          type,
          amount: new Decimal(amount),
          reason,
        },
      });

      if (type === 'PAY_IN') {
        await tx.cashShift.update({
          where: { id: shift.id },
          data: {
            totalPayIn: { increment: new Decimal(amount) },
            expectedCashAmount: { increment: new Decimal(amount) },
          },
        });
      } else {
        await tx.cashShift.update({
          where: { id: shift.id },
          data: {
            totalPayOut: { increment: new Decimal(amount) },
            expectedCashAmount: { decrement: new Decimal(amount) },
          },
        });
      }

      return movement;
    });
  }

  /**
   * Performs blind shift closing and generates the final Z-Report data.
   */
  static async closeShift(params: {
    shiftId: string;
    cashierUserId: string;
    actualCashCounted: number;
    closingNotes?: string;
    approvedByManagerId?: string;
  }) {
    const { shiftId, cashierUserId, actualCashCounted, closingNotes, approvedByManagerId } = params;

    const shift = await prisma.cashShift.findUnique({
      where: { id: shiftId },
      include: {
        cashier: { select: { fullName: true, username: true } },
        terminal: { select: { terminalCode: true } },
        cashMovements: true,
      },
    });

    if (!shift || shift.status === 'CLOSED') {
      throw new AppError('Shift is already closed or does not exist', 400);
    }

    const expectedCash = Number(shift.expectedCashAmount);
    const discrepancy = Number((actualCashCounted - expectedCash).toFixed(2));

    const closedShift = await prisma.cashShift.update({
      where: { id: shiftId },
      data: {
        closedAt: new Date(),
        status: 'CLOSED',
        actualCashAmount: new Decimal(actualCashCounted),
        cashDiscrepancy: new Decimal(discrepancy),
        closingNotes,
        approvedByUserId: approvedByManagerId,
      },
    });

    // Record audit
    await prisma.auditLog.create({
      data: {
        branchId: shift.branchId,
        userId: cashierUserId,
        terminalId: shift.terminalId,
        action: 'SHIFT_CLOSED',
        resourceType: 'CASH_SHIFT',
        resourceId: shift.id,
        afterStateJson: JSON.stringify({
          openingFloat: Number(shift.openingFloat),
          cashSales: Number(shift.totalCashSales),
          expectedCash,
          actualCounted: actualCashCounted,
          discrepancy,
        }),
      },
    });

    return {
      shift: closedShift,
      summary: {
        openingFloat: Number(shift.openingFloat),
        totalCashSales: Number(shift.totalCashSales),
        totalUpiSales: Number(shift.totalUpiSales),
        totalCardSales: Number(shift.totalCardSales),
        totalSales: Number(shift.totalCashSales) + Number(shift.totalUpiSales) + Number(shift.totalCardSales),
        totalPayIn: Number(shift.totalPayIn),
        totalPayOut: Number(shift.totalPayOut),
        expectedCash,
        actualCounted: actualCashCounted,
        discrepancy,
      },
    };
  }

  /**
   * Generates an interim X-Report (without closing the shift).
   */
  static async getXReport(shiftId: string) {
    const shift = await prisma.cashShift.findUnique({
      where: { id: shiftId },
      include: {
        cashier: { select: { fullName: true } },
        terminal: { select: { terminalCode: true } },
        cashMovements: true,
        invoices: {
          select: { id: true, invoiceNumber: true, finalTotalAmount: true, status: true },
        },
      },
    });

    if (!shift) {
      throw new AppError('Shift not found', 404);
    }

    return {
      reportType: 'X-REPORT (Interim Shift Reading)',
      shiftId: shift.id,
      openedAt: shift.openedAt,
      cashier: shift.cashier.fullName,
      terminal: shift.terminal.terminalCode,
      openingFloat: Number(shift.openingFloat),
      cashSales: Number(shift.totalCashSales),
      upiSales: Number(shift.totalUpiSales),
      cardSales: Number(shift.totalCardSales),
      payIn: Number(shift.totalPayIn),
      payOut: Number(shift.totalPayOut),
      expectedCash: Number(shift.expectedCashAmount),
      invoicesCount: shift.invoices.length,
    };
  }
}
