import express from 'express';
import { 
  placeOrder, 
  getOrderQueues, 
  getOrderById, 
  getMyOrders, 
  acceptOrder, 
  updateOrderStatus,
  reorderValidate,
  applyDiscount,
  getCustomerOrders
} from '../controllers/orderController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

// USER specific routes
router.post(
  '/', 
  authorize('USER'), 
  validateBody(['items']), 
  placeOrder
);
router.get('/my-orders', authorize('USER'), getMyOrders);
router.post('/reorder-validate', authorize('USER'), validateBody(['orderId']), reorderValidate);

// ADMIN specific routes
router.get('/queues', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getOrderQueues);
router.put('/:id/accept', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), acceptOrder);
router.put('/:id/status', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), updateOrderStatus);
router.put('/:id/apply-discount', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), validateBody(['discountPercentage', 'discountType']), applyDiscount);

// Common route (Both Admin and User can view specific order details)
router.get('/customer/:customerId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'ACCOUNTS_MANAGER'), getCustomerOrders);
router.get('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'DELIVERY_MANAGER', 'USER'), getOrderById);

export default router;
