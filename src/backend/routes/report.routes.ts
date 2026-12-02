import { Router } from 'express';
import { ReportController } from '../controllers/report.controller.js';
import { authenticateUser, requirePermission } from '../middlewares/auth.js';

const router = Router();

router.use(authenticateUser);

router.get('/dashboard', requirePermission('reports:daily_sales'), ReportController.getDashboard);
router.get('/sales', requirePermission('reports:daily_sales'), ReportController.getSalesReport);
router.get('/items', requirePermission('reports:daily_sales'), ReportController.getItemWiseSales);
router.get('/gstr-1', requirePermission('reports:gst_financials'), ReportController.getGSTR1TaxSummary);

export const reportRoutes = router;
