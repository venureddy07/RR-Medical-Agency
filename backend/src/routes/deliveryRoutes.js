import express from 'express';
import { 
  getDeliveryList, 
  getRouteSolver, 
  getNodesAndEdges,
  assignDelivery, 
  updateDeliveryStatus 
} from '../controllers/deliveryController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER', 'ORDER_MANAGER'), getDeliveryList);
router.get('/nodes-edges', authorize('SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER'), getNodesAndEdges);
router.get('/solve-route', authorize('SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER'), getRouteSolver);
router.put('/:id/assign', authorize('SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER', 'ORDER_MANAGER'), validateBody(['staffId']), assignDelivery);
router.put('/:id/status', authorize('SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER'), validateBody(['status']), updateDeliveryStatus);

export default router;
