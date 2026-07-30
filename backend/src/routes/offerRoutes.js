import express from 'express';
import { 
  getOffersConfig, 
  createOfferConfig, 
  updateOfferConfig, 
  deleteOfferConfig, 
  getCustomerKPIs, 
  applyOffer, 
  removeAppliedOffer, 
  getOffersReport,
  getMedicineStockStatus
} from '../controllers/offerController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

// Offers Configuration Rules (Super Admin / Admin only)
router.get('/config', authorize('SUPER_ADMIN', 'ADMIN'), getOffersConfig);
router.post('/config', authorize('SUPER_ADMIN', 'ADMIN'), createOfferConfig);
router.put('/config/:id', authorize('SUPER_ADMIN', 'ADMIN'), updateOfferConfig);
router.delete('/config/:id', authorize('SUPER_ADMIN', 'ADMIN'), deleteOfferConfig);

// Customer KPIs (Super Admin / Admin / Order Manager)
router.get('/customer-kpis/:customerId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getCustomerKPIs);

// Apply & Remove Offers (Super Admin / Admin / Order Manager)
router.post('/apply', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), applyOffer);
router.delete('/apply/:id', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), removeAppliedOffer);
router.get('/stock/:medicineId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getMedicineStockStatus);

// Offers Analytics Report (Super Admin / Admin only)
router.get('/report', authorize('SUPER_ADMIN', 'ADMIN'), getOffersReport);

export default router;
