import express from 'express';
import { 
  getAppliedOffers,
  getOffersConfig, 
  createOfferConfig, 
  updateOfferConfig, 
  updateOfferConfigStatus,
  getCustomerKPIs, 
  applyOffer, 
  removeAppliedOffer, 
  getOffersReport,
  getMedicineStockStatus,
  getActiveOffersForCustomer
} from '../controllers/offerController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

// 0. GET /api/offers/active
router.get('/active', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'USER'), getActiveOffersForCustomer);

// 1. GET /api/offers
router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getAppliedOffers);

// 2. GET /api/offers/config
router.get('/config', authorize('SUPER_ADMIN', 'ADMIN'), getOffersConfig);

// 3. POST /api/offers/config
router.post('/config', authorize('SUPER_ADMIN', 'ADMIN'), createOfferConfig);

// 4. PUT /api/offers/config/:id
router.put('/config/:id', authorize('SUPER_ADMIN', 'ADMIN'), updateOfferConfig);

// 5. PATCH /api/offers/config/:id/status
router.patch('/config/:id/status', authorize('SUPER_ADMIN', 'ADMIN'), updateOfferConfigStatus);

// 6. GET /api/offers/customer-kpis/:customerId
router.get('/customer-kpis/:customerId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getCustomerKPIs);

// 7. POST /api/offers/apply
router.post('/apply', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), applyOffer);

// 8. DELETE /api/offers/remove/:offerId
router.delete('/remove/:offerId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), removeAppliedOffer);

// 9. GET /api/offers/report
router.get('/report', authorize('SUPER_ADMIN', 'ADMIN'), getOffersReport);

// 10. GET /api/offers/stock/:medicineId
router.get('/stock/:medicineId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getMedicineStockStatus);

export default router;
