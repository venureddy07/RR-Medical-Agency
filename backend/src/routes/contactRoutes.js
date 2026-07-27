import express from 'express';
import {
  createMessage,
  getAllMessages,
  getMessageDetails,
  updateMessageStatus,
  changeCategory,
  changePriority,
  deleteMessage
} from '../controllers/contactController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public submission path
router.post('/', createMessage);

// Protected routes with fine-grained authorization
router.get(
  '/', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'), 
  getAllMessages
);

router.get(
  '/:id', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'), 
  getMessageDetails
);

router.put(
  '/:id/status', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN'), 
  updateMessageStatus
);

router.put(
  '/:id/category', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN'), 
  changeCategory
);

router.put(
  '/:id/priority', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN'), 
  changePriority
);

router.delete(
  '/:id', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN'), 
  deleteMessage
);

export default router;
