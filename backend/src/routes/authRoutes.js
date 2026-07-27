import express from 'express';
import { register, login, getMe, logout, changePassword, updateProfile } from '../controllers/authController.js';
import protect from '../middleware/authMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';
import handleProfileUpload from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.post(
  '/register',
  validateBody([
    'businessName',
    'contactPerson',
    'businessType',
    'drugLicenseNumber',
    'gstNumber',
    'phone',
    'email',
    'address',
    'city',
    'state',
    'pinCode',
    'password'
  ]),
  register
);

router.post(
  '/login',
  validateBody(['emailOrBusinessId', 'password']),
  login
);

router.get('/me', protect, getMe);

router.post('/logout', protect, logout);
router.post('/change-password', protect, changePassword);
router.put('/profile', protect, handleProfileUpload, updateProfile);

export default router;

