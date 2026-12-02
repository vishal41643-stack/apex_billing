import { Request, Response, NextFunction } from 'express';
import { ShiftService } from '../services/shift.service.js';

export class ShiftController {
  static async openShift(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const terminalId = req.user!.terminalId || (req.headers['x-terminal-id'] as string) || '';
      const cashierUserId = req.user!.userId;
      const { openingFloat } = req.body;

      const shift = await ShiftService.openShift({
        branchId,
        terminalId,
        cashierUserId,
        openingFloat: Number(openingFloat),
      });

      return res.status(201).json({
        success: true,
        message: 'Shift opened successfully',
        data: shift,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getCurrentShift(req: Request, res: Response, next: NextFunction) {
    try {
      const cashierUserId = req.user!.userId;
      const shift = await ShiftService.getCurrentShift(cashierUserId);

      return res.status(200).json({
        success: true,
        data: shift,
      });
    } catch (err) {
      next(err);
    }
  }

  static async recordCashMovement(req: Request, res: Response, next: NextFunction) {
    try {
      const cashierUserId = req.user!.userId;
      const { type, amount, reason } = req.body;

      const movement = await ShiftService.recordCashMovement({
        cashierUserId,
        type,
        amount: Number(amount),
        reason,
      });

      return res.status(201).json({
        success: true,
        message: `Cash ${type === 'PAY_IN' ? 'Pay-In' : 'Pay-Out'} recorded successfully`,
        data: movement,
      });
    } catch (err) {
      next(err);
    }
  }

  static async closeShift(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const cashierUserId = req.user!.userId;
      const { actualCashCounted, closingNotes, approvedByManagerId } = req.body;

      const result = await ShiftService.closeShift({
        shiftId: id,
        cashierUserId,
        actualCashCounted: Number(actualCashCounted),
        closingNotes,
        approvedByManagerId,
      });

      return res.status(200).json({
        success: true,
        message: 'Shift closed and Z-Report generated',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getXReport(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const report = await ShiftService.getXReport(id);

      return res.status(200).json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  }
}
