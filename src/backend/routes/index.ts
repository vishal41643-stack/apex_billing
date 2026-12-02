import { Router } from 'express';
import { authRoutes } from './auth.routes.js';
import { menuRoutes } from './menu.routes.js';
import { invoiceRoutes } from './invoice.routes.js';
import { paymentRoutes } from './payment.routes.js';
import { shiftRoutes } from './shift.routes.js';
import { reportRoutes } from './report.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ONLINE',
    system: 'ApexBilling Restaurant Engine',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/menu', menuRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/payments', paymentRoutes);
router.use('/shifts', shiftRoutes);
router.use('/reports', reportRoutes);

export const apiRoutes = router;
