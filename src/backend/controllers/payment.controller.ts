import { Request, Response, NextFunction } from 'express';
import { PaymentService } from '../services/payment.service.js';

export class PaymentController {
  static async settleInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const terminalId = req.user!.terminalId || (req.headers['x-terminal-id'] as string) || '';
      const cashierUserId = req.user!.userId;

      const result = await PaymentService.settleInvoice({
        branchId,
        terminalId,
        cashierUserId,
        dto: req.body,
      });

      return res.status(200).json({
        success: true,
        message: 'Payment recorded successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async generateDynamicUPI(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const { invoiceNumber, amount } = req.body;

      const result = await PaymentService.generateDynamicUPI(branchId, invoiceNumber, Number(amount));

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async refundPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { refundAmount, reason, supervisorOverrideToken } = req.body;
      const branchId = req.user!.branchId;
      const userId = req.user!.userId;

      const result = await PaymentService.refundPayment({
        paymentId: id,
        branchId,
        userId,
        refundAmount: Number(refundAmount),
        reason,
        supervisorOverrideToken,
      });

      return res.status(200).json({
        success: true,
        message: 'Payment refunded successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}
