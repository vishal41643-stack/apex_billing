import { prisma } from '../config/database.js';

export class ReportService {
  /**
   * Retrieves live dashboard metrics for today.
   */
  static async getDashboardMetrics(branchId: string) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [todayInvoices, todayPayments] = await Promise.all([
      prisma.invoice.findMany({
        where: {
          branchId,
          createdAt: { gte: todayStart, lte: todayEnd },
        },
        select: {
          id: true,
          status: true,
          finalTotalAmount: true,
          taxableAmount: true,
          cgstAmount: true,
          sgstAmount: true,
          igstAmount: true,
          discountAmount: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          branchId,
          createdAt: { gte: todayStart, lte: todayEnd },
          status: 'SUCCESS',
        },
        select: {
          paymentMethod: true,
          amount: true,
        },
      }),
    ]);

    const activeInvoices = todayInvoices.filter((inv) => inv.status !== 'CANCELLED');
    const cancelledCount = todayInvoices.filter((inv) => inv.status === 'CANCELLED').length;

    const totalGrossSales = activeInvoices.reduce((acc, inv) => acc + Number(inv.finalTotalAmount), 0);
    const totalTaxableSales = activeInvoices.reduce((acc, inv) => acc + Number(inv.taxableAmount), 0);
    const totalTax = activeInvoices.reduce(
      (acc, inv) => acc + Number(inv.cgstAmount) + Number(inv.sgstAmount) + Number(inv.igstAmount),
      0
    );
    const totalDiscounts = activeInvoices.reduce((acc, inv) => acc + Number(inv.discountAmount), 0);

    let cashCollection = 0;
    let upiCollection = 0;
    let cardCollection = 0;

    for (const p of todayPayments) {
      if (p.paymentMethod === 'CASH') cashCollection += Number(p.amount);
      if (p.paymentMethod === 'UPI') upiCollection += Number(p.amount);
      if (p.paymentMethod === 'CARD') cardCollection += Number(p.amount);
    }

    const averageBillValue = activeInvoices.length > 0 ? Number((totalGrossSales / activeInvoices.length).toFixed(2)) : 0;

    return {
      todayDate: todayStart.toISOString().split('T')[0],
      totalInvoicesCount: activeInvoices.length,
      cancelledInvoicesCount: cancelledCount,
      totalGrossSales: Number(totalGrossSales.toFixed(2)),
      totalTaxableSales: Number(totalTaxableSales.toFixed(2)),
      totalTaxCollected: Number(totalTax.toFixed(2)),
      totalDiscountsGiven: Number(totalDiscounts.toFixed(2)),
      averageBillValue,
      collections: {
        cash: Number(cashCollection.toFixed(2)),
        upi: Number(upiCollection.toFixed(2)),
        card: Number(cardCollection.toFixed(2)),
        total: Number((cashCollection + upiCollection + cardCollection).toFixed(2)),
      },
    };
  }

  /**
   * Generates a date-range sales report.
   */
  static async getSalesReport(branchId: string, startDate: Date, endDate: Date) {
    const invoices = await prisma.invoice.findMany({
      where: {
        branchId,
        createdAt: { gte: startDate, lte: endDate },
        status: { not: 'CANCELLED' },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { phone: true, name: true } },
        cashier: { select: { fullName: true } },
        allocations: { include: { payment: true } },
      },
    });

    const summary = invoices.reduce(
      (acc, inv) => {
        acc.totalSales += Number(inv.finalTotalAmount);
        acc.taxableAmount += Number(inv.taxableAmount);
        acc.cgst += Number(inv.cgstAmount);
        acc.sgst += Number(inv.sgstAmount);
        acc.igst += Number(inv.igstAmount);
        acc.discount += Number(inv.discountAmount);
        return acc;
      },
      { totalSales: 0, taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, discount: 0 }
    );

    return {
      period: { startDate, endDate },
      totalInvoices: invoices.length,
      summary: {
        totalSales: Number(summary.totalSales.toFixed(2)),
        taxableAmount: Number(summary.taxableAmount.toFixed(2)),
        totalTax: Number((summary.cgst + summary.sgst + summary.igst).toFixed(2)),
        cgst: Number(summary.cgst.toFixed(2)),
        sgst: Number(summary.sgst.toFixed(2)),
        igst: Number(summary.igst.toFixed(2)),
        totalDiscount: Number(summary.discount.toFixed(2)),
      },
      invoices,
    };
  }

  /**
   * Generates an item-wise sales performance report.
   */
  static async getItemWiseSales(branchId: string, startDate: Date, endDate: Date) {
    const items = await prisma.invoiceLineItem.findMany({
      where: {
        invoice: {
          branchId,
          createdAt: { gte: startDate, lte: endDate },
          status: { not: 'CANCELLED' },
        },
      },
    });

    const map = new Map<string, { itemName: string; quantity: number; totalRevenue: number }>();

    for (const item of items) {
      const key = item.itemNameSnapshot;
      const existing = map.get(key) || { itemName: key, quantity: 0, totalRevenue: 0 };
      existing.quantity += Number(item.quantity);
      existing.totalRevenue += Number(item.lineTotal);
      map.set(key, existing);
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.totalRevenue - a.totalRevenue);

    return {
      period: { startDate, endDate },
      items: sorted.map((s) => ({
        ...s,
        totalRevenue: Number(s.totalRevenue.toFixed(2)),
      })),
    };
  }

  /**
   * Generates a GSTR-1 compliant tax slab summary.
   */
  static async getGSTR1TaxSummary(branchId: string, startDate: Date, endDate: Date) {
    const taxRows = await prisma.invoiceTaxBreakdown.findMany({
      where: {
        invoice: {
          branchId,
          createdAt: { gte: startDate, lte: endDate },
          status: { not: 'CANCELLED' },
        },
      },
    });

    const slabMap = new Map<
      number,
      { taxRate: number; taxableAmount: number; cgstAmount: number; sgstAmount: number; igstAmount: number; totalTax: number }
    >();

    for (const row of taxRows) {
      const rate = Number(row.taxRate);
      const existing = slabMap.get(rate) || {
        taxRate: rate,
        taxableAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalTax: 0,
      };

      existing.taxableAmount += Number(row.taxableAmount);
      existing.cgstAmount += Number(row.cgstAmount);
      existing.sgstAmount += Number(row.sgstAmount);
      existing.igstAmount += Number(row.igstAmount);
      existing.totalTax += Number(row.totalTaxAmount);

      slabMap.set(rate, existing);
    }

    const slabs = Array.from(slabMap.values()).map((s) => ({
      taxRate: s.taxRate,
      taxableAmount: Number(s.taxableAmount.toFixed(2)),
      cgstAmount: Number(s.cgstAmount.toFixed(2)),
      sgstAmount: Number(s.sgstAmount.toFixed(2)),
      igstAmount: Number(s.igstAmount.toFixed(2)),
      totalTax: Number(s.totalTax.toFixed(2)),
    }));

    return {
      period: { startDate, endDate },
      slabs,
    };
  }
}
