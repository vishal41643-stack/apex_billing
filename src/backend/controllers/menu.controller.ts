import { Request, Response, NextFunction } from 'express';
import { MenuService } from '../services/menu.service.js';

export class MenuController {
  static async getCatalog(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const includeUnavailable = req.query.includeUnavailable === 'true';

      const categories = await MenuService.getCatalog(branchId, includeUnavailable);

      return res.status(200).json({
        success: true,
        data: categories,
      });
    } catch (err) {
      next(err);
    }
  }

  static async searchItems(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const q = (req.query.q as string) || '';

      const items = await MenuService.searchItems(branchId, q);

      return res.status(200).json({
        success: true,
        data: items,
      });
    } catch (err) {
      next(err);
    }
  }

  static async saveCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const result = await MenuService.saveCategory(branchId, req.body);

      return res.status(200).json({
        success: true,
        message: 'Category saved successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async saveItem(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = req.user!.branchId;
      const result = await MenuService.saveItem(branchId, req.body);

      return res.status(200).json({
        success: true,
        message: 'Menu item saved successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async toggleAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { isAvailable } = req.body;

      const item = await MenuService.toggleAvailability(id, isAvailable);

      return res.status(200).json({
        success: true,
        message: `Item availability updated to ${isAvailable ? 'Available' : 'Unavailable'}`,
        data: item,
      });
    } catch (err) {
      next(err);
    }
  }
}
