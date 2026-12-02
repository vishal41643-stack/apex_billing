import { Router } from 'express';
import { z } from 'zod';
import { MenuController } from '../controllers/menu.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticateUser, requirePermission } from '../middlewares/auth.js';

const router = Router();

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Category name is required'),
  displayOrder: z.number().int().optional(),
  colorCode: z.string().optional(),
  isActive: z.boolean().optional(),
});

const itemSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1, 'Category ID is required'),
  name: z.string().min(1, 'Item name is required'),
  shortCode: z.string().optional(),
  barcode: z.string().optional(),
  description: z.string().optional(),
  basePrice: z.number().nonnegative('Base price must be >= 0'),
  hsnCode: z.string().optional(),
  taxRate: z.number().nonnegative('Tax rate must be >= 0'),
  isAvailable: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        price: z.number().nonnegative(),
        isAvailable: z.boolean().optional(),
      })
    )
    .optional(),
});

const toggleSchema = z.object({
  isAvailable: z.boolean(),
});

router.use(authenticateUser);

router.get('/catalog', requirePermission('menu:view'), MenuController.getCatalog);
router.get('/search', requirePermission('menu:view'), MenuController.searchItems);

router.post('/categories', requirePermission('menu:edit_prices'), validate({ body: categorySchema }), MenuController.saveCategory);
router.post('/items', requirePermission('menu:edit_prices'), validate({ body: itemSchema }), MenuController.saveItem);
router.patch('/items/:id/toggle', requirePermission('menu:toggle_availability'), validate({ body: toggleSchema }), MenuController.toggleAvailability);

export const menuRoutes = router;
