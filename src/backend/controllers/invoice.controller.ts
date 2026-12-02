import { Request, Response, NextFunction } from 'express';
import { InvoiceService } from '../services/invoice.service.js';
import { PrinterService } from '../services/printer.service.js';

export class InvoiceController {
  static async createInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const terminalId = req.user!.terminalId || (req.headers['x-terminal-id'] as string) || '';
      const cashierUserId = req.user!.userId;

      const invoice = await InvoiceService.createInvoice({
        branchId,
        terminalId,
        cashierUserId,
        dto: req.body,
      });

      return res.status(201).json({
        success: true,
        message: 'Invoice created successfully',
        data: invoice,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getInvoiceById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const invoice = await InvoiceService.getInvoiceById(id);

      return res.status(200).json({
        success: true,
        data: invoice,
      });
    } catch (err) {
      next(err);
    }
  }

  static async cancelInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { reason, supervisorOverrideToken } = req.body;
      const branchId = req.user!.branchId;
      const userId = req.user!.userId;

      const updated = await InvoiceService.cancelInvoice({
        invoiceId: id,
        branchId,
        userId,
        reason,
        supervisorOverrideToken,
      });

      return res.status(200).json({
        success: true,
        message: 'Invoice cancelled successfully',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  static async holdBill(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const terminalId = req.user!.terminalId || (req.headers['x-terminal-id'] as string) || '';
      const cashierUserId = req.user!.userId;

      const held = await InvoiceService.holdBill({
        branchId,
        terminalId,
        cashierUserId,
        orderType: req.body.orderType,
        tableOrTokenLabel: req.body.tableOrTokenLabel,
        customerPhone: req.body.customerPhone,
        customerName: req.body.customerName,
        cartDataJson: JSON.stringify(req.body.cartItems),
      });

      return res.status(201).json({
        success: true,
        message: 'Bill held successfully',
        data: held,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getHeldBills(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const terminalId = req.user!.terminalId || (req.headers['x-terminal-id'] as string) || '';

      const bills = await InvoiceService.getHeldBills(branchId, terminalId);

      return res.status(200).json({
        success: true,
        data: bills,
      });
    } catch (err) {
      next(err);
    }
  }

  static async resumeHeldBill(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const resumed = await InvoiceService.resumeHeldBill(id);

      return res.status(200).json({
        success: true,
        message: 'Bill resumed',
        data: {
          ...resumed,
          cartItems: JSON.parse(resumed.cartDataJson),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  static async listInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const status = req.query.status as any;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : undefined;
      const searchQuery = req.query.q as string;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const result = await InvoiceService.listInvoices({
        branchId,
        status,
        startDate,
        endDate,
        searchQuery,
        page,
        limit,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async printInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const isReprint = req.query.reprint === 'true';

      const printResult = await PrinterService.printInvoice(id, isReprint);

      return res.status(200).json({
        success: true,
        message: 'Print job processed',
        data: printResult,
      });
    } catch (err) {
      next(err);
    }
  }
}
