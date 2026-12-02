import { Router } from 'express';
import { z } from 'zod';
import { PaymentController } from '../controllers/payment.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticateUser, requirePermission } from '../middlewares/auth.js';

const router = Router();

const settleSchema = z.object({
  invoiceId: z.string().min(1, 'Invoice ID is required'),
  payments: z
    .array(
      z.object({
        paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'CREDIT']),
        amount: z.number().positive('Payment amount must be > 0'),
        transactionReference: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .min(1, 'Must include at least 1 payment tender'),
  cashTendered: z.number().nonnegative().optional(),
});

const dynamicUpiSchema = z.object({
  invoiceNumber: z.string().min(1, 'Invoice number is required'),
  amount: z.number().positive('Amount must be > 0'),
});

const refundSchema = z.object({
  refundAmount: z.number().positive('Refund amount must be > 0'),
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
  supervisorOverrideToken: z.string().min(1, 'Supervisor override token is required'),
});

router.use(authenticateUser);

router.post('/settle', requirePermission('payment:collect'), validate({ body: settleSchema }), PaymentController.settleInvoice);
router.post('/dynamic-upi', requirePermission('payment:collect'), validate({ body: dynamicUpiSchema }), PaymentController.generateDynamicUPI);
router.post('/:id/refund', requirePermission('payment:refund'), validate({ body: refundSchema }), PaymentController.refundPayment);

export const paymentRoutes = router;
