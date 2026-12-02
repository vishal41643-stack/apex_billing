import { Request, Response, NextFunction } from 'express';
import { ReportService } from '../services/report.service.js';

export class ReportController {
  static async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const metrics = await ReportService.getDashboardMetrics(branchId);

      return res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getSalesReport(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();

      const report = await ReportService.getSalesReport(branchId, startDate, endDate);

      return res.status(200).json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getItemWiseSales(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();

      const report = await ReportService.getItemWiseSales(branchId, startDate, endDate);

      return res.status(200).json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getGSTR1TaxSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const startDate = req.query.startDate ? new Date(req.query.startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const endDate = req.query.endDate ? new Date(req.query.endDate as string) : new Date();

      const summary = await ReportService.getGSTR1TaxSummary(branchId, startDate, endDate);

      return res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  }
}
