import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  getInvoices,
  getInvoiceById,
  requestExtension,
  recordPayment,
  payInvoice,
  updateInvoiceStatus,
  getCustomerLedger,
  getPaymentReports,
  submitPortalPayment,
  verifyPayment,
  getPendingVerifications,
  createInvoice,
  editInvoice,
  getAdminInvoices
} from '../controllers/paymentController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

// Multer upload config
const uploadDir = 'uploads/payments';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'pay-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid format: Only JPG, JPEG, PNG, and PDF are supported.'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: fileFilter
});

router.use(protect);

// Shared Invoice list and single view
router.get('/invoices', getInvoices);
router.get('/invoices/:id', getInvoiceById);

// Customer specific operations
router.post('/invoices/:id/request-extension', authorize('USER'), requestExtension);
router.post('/pay', authorize('USER'), validateBody(['invoiceId', 'amount', 'paymentMethod']), payInvoice);
router.get('/ledger', authorize('USER'), getCustomerLedger);
router.post('/submit', authorize('USER'), upload.single('screenshot'), submitPortalPayment);

// Admin / Accounts staff specific operations
router.post('/record', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), validateBody(['invoiceId', 'amount', 'paymentMethod']), recordPayment);
router.put('/invoices/:id/status', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), validateBody(['status']), updateInvoiceStatus);
router.get('/ledger/:customerId', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), getCustomerLedger);
router.get('/reports', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), getPaymentReports);
router.get('/pending', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), getPendingVerifications);
router.put('/verify/:paymentId', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), verifyPayment);
router.post('/invoices', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), validateBody(['customerId', 'totalAmount']), createInvoice);
router.put('/invoices/:id', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), editInvoice);
router.get('/admin/invoices', authorize('SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'), getAdminInvoices);

export default router;
