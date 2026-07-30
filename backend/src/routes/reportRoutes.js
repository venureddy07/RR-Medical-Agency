import express from 'express';
import { 
  getSalesReport, 
  getTopSellingMedicines, 
  getCustomerPurchaseReport,
  getDiscountReport,
  getDashboardAnalytics
} from '../controllers/reportController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/sales', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'), getSalesReport);
router.get('/top-medicines', authorize('SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER'), getTopSellingMedicines);
router.get('/customer-purchases', authorize('SUPER_ADMIN', 'ADMIN'), getCustomerPurchaseReport);
router.get('/discounts', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'), getDiscountReport);
router.get('/dashboard-analytics', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), getDashboardAnalytics);

export default router;
