import express from 'express';
import {
  getAllCustomers, 
  getCustomerById, 
  updateCustomerStatus, 
  updateProfile,
  updateCustomerDiscount,
  deleteCustomer,
  getActiveApprovedCustomers
} from '../controllers/customerController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

// USER profile update
router.put(
  '/profile', 
  authorize('USER'), 
  validateBody(['contactPerson', 'phone', 'email', 'address', 'city', 'state', 'pinCode']), 
  updateProfile
);

// ADMIN features
router.get('/active', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'ACCOUNTS_MANAGER'), getActiveApprovedCustomers);
router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'ACCOUNTS_MANAGER'), getAllCustomers);
router.get('/:id', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'ACCOUNTS_MANAGER'), getCustomerById);
router.put('/:id/status', authorize('SUPER_ADMIN', 'ADMIN'), validateBody(['status']), updateCustomerStatus);
router.put('/:id/discount', authorize('SUPER_ADMIN', 'ADMIN'), validateBody(['customerType', 'defaultDiscountPercentage', 'discountEnabled']), updateCustomerDiscount);
router.delete('/:id', authorize('SUPER_ADMIN'), deleteCustomer);

export default router;
