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
router.use(authorize('SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER'));

router.get('/', getDeliveryList);
router.get('/nodes-edges', getNodesAndEdges);
router.get('/solve-route', getRouteSolver);
router.put('/:id/assign', validateBody(['staffId']), assignDelivery);
router.put('/:id/status', validateBody(['status']), updateDeliveryStatus);

export default router;
