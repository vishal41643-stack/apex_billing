import { Router } from 'express';
import { z } from 'zod';
import { InvoiceController } from '../controllers/invoice.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticateUser, requirePermission, requireOpenShift } from '../middlewares/auth.js';

const router = Router();

const createInvoiceSchema = z.object({
  orderType: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']).default('TAKEAWAY'),
  tableOrTokenLabel: z.string().optional(),
  customerId: z.string().optional(),
  customerPhone: z.string().optional(),
  customerName: z.string().optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().optional(),
        itemName: z.string().min(1, 'Item name is required'),
        variantName: z.string().optional(),
        hsnCode: z.string().optional(),
        quantity: z.number().positive('Quantity must be > 0'),
        unitPrice: z.number().nonnegative('Unit price must be >= 0'),
        discountAmount: z.number().nonnegative().optional(),
        taxRate: z.number().nonnegative('Tax rate must be >= 0'),
        notes: z.string().optional(),
      })
    )
    .min(1, 'Cart must have at least 1 item'),
  billDiscountType: z.enum(['PERCENT', 'FLAT']).optional(),
  billDiscountValue: z.number().nonnegative().optional(),
  serviceChargePercent: z.number().nonnegative().optional(),
  isInterState: z.boolean().optional(),
  notes: z.string().optional(),
  supervisorOverrideToken: z.string().optional(),
});

const cancelInvoiceSchema = z.object({
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
  supervisorOverrideToken: z.string().min(1, 'Supervisor override token is required'),
});

const holdBillSchema = z.object({
  orderType: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']).default('TAKEAWAY'),
  tableOrTokenLabel: z.string().optional(),
  customerPhone: z.string().optional(),
  customerName: z.string().optional(),
  cartItems: z.array(z.any()).min(1),
});

router.use(authenticateUser);

router.post(
  '/',
  requirePermission('pos:create_invoice'),
  requireOpenShift,
  validate({ body: createInvoiceSchema }),
  InvoiceController.createInvoice
);

router.get('/', requirePermission('pos:create_invoice'), InvoiceController.listInvoices);
router.get('/held', requirePermission('pos:hold_resume'), InvoiceController.getHeldBills);
router.post('/held', requirePermission('pos:hold_resume'), validate({ body: holdBillSchema }), InvoiceController.holdBill);
router.post('/held/:id/resume', requirePermission('pos:hold_resume'), InvoiceController.resumeHeldBill);

router.get('/:id', requirePermission('pos:create_invoice'), InvoiceController.getInvoiceById);
router.post(
  '/:id/cancel',
  requirePermission('pos:cancel_invoice'),
  validate({ body: cancelInvoiceSchema }),
  InvoiceController.cancelInvoice
);
router.post('/:id/print', requirePermission('print:receipt'), InvoiceController.printInvoice);

export const invoiceRoutes = router;
