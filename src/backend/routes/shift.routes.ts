import { Router } from 'express';
import { z } from 'zod';
import { ShiftController } from '../controllers/shift.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticateUser, requirePermission } from '../middlewares/auth.js';

const router = Router();

const openShiftSchema = z.object({
  openingFloat: z.number().nonnegative('Opening float must be >= 0'),
});

const cashMovementSchema = z.object({
  type: z.enum(['PAY_IN', 'PAY_OUT']),
  amount: z.number().positive('Amount must be > 0'),
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
});

const closeShiftSchema = z.object({
  actualCashCounted: z.number().nonnegative('Cash count must be >= 0'),
  closingNotes: z.string().optional(),
  approvedByManagerId: z.string().optional(),
});

router.use(authenticateUser);

router.post('/open', requirePermission('shift:open_close'), validate({ body: openShiftSchema }), ShiftController.openShift);
router.get('/current', requirePermission('shift:open_close'), ShiftController.getCurrentShift);
router.post('/cash-movement', requirePermission('shift:petty_cash'), validate({ body: cashMovementSchema }), ShiftController.recordCashMovement);
router.post('/:id/close', requirePermission('shift:open_close'), validate({ body: closeShiftSchema }), ShiftController.closeShift);
router.get('/:id/x-report', requirePermission('shift:view_expected_cash'), ShiftController.getXReport);

export const shiftRoutes = router;
