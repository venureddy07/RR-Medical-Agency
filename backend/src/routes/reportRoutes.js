import express from 'express';
import { 
  getSalesReport, 
  getTopSellingMedicines, 
  getCustomerPurchaseReport,
  getDiscountReport
} from '../controllers/reportController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);
router.use(authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'));

router.get('/sales', getSalesReport);
router.get('/top-medicines', getTopSellingMedicines);
router.get('/customer-purchases', getCustomerPurchaseReport);
router.get('/discounts', getDiscountReport);

export default router;
