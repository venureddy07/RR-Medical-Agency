import express from 'express';
import {
    getAllStaff,
    addStaff,
    activateStaff,
    deactivateStaff,
    deleteStaff,
    updateStaff,
    resetStaffPassword,
    toggleAdminAuthority
} from "../controllers/staffController.js";
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

import handleProfileUpload from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'), getAllStaff);
router.post(
  '/', 
  authorize('SUPER_ADMIN', 'ADMIN'),
  validateBody(['staffName', 'email', 'phone', 'role', 'password']), 
  addStaff
);
router.put('/:id', authorize('SUPER_ADMIN', 'ADMIN'), handleProfileUpload, updateStaff);
router.post('/:id/reset-password', authorize('SUPER_ADMIN'), resetStaffPassword);
router.put('/:id/deactivate', authorize('SUPER_ADMIN', 'ADMIN'), deactivateStaff);
router.put(
    "/:id/activate",
    authorize("SUPER_ADMIN","ADMIN"),
    activateStaff
);
router.delete('/:id', authorize('SUPER_ADMIN'), deleteStaff);

// Delegated Admin Authority (SUPER_ADMIN only)
router.put('/:id/admin-authority', authorize('SUPER_ADMIN'), toggleAdminAuthority);

export default router;
