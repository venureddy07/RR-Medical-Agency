import express from 'express';
import {
  getInvoices,
  getInvoiceById,
  requestExtension,
  recordPayment,
  payInvoice,
  updateInvoiceStatus,
  getCustomerLedger,
  getPaymentReports
} from '../controllers/paymentController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

// Shared Invoice list and single view
router.get('/invoices', getInvoices);
router.get('/invoices/:id', getInvoiceById);

// Customer specific operations
router.post('/invoices/:id/request-extension', authorize('USER'), requestExtension);
router.post('/pay', authorize('USER'), validateBody(['invoiceId', 'amount', 'paymentMethod']), payInvoice);
router.get('/ledger', authorize('USER'), getCustomerLedger);

// Admin specific operations
router.post('/record', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), validateBody(['invoiceId', 'amount', 'paymentMethod']), recordPayment);
router.put('/invoices/:id/status', authorize('SUPER_ADMIN', 'ADMIN'), validateBody(['status']), updateInvoiceStatus);
router.get('/ledger/:customerId', authorize('SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'), getCustomerLedger);
router.get('/reports', authorize('SUPER_ADMIN', 'ADMIN'), getPaymentReports);

export default router;
