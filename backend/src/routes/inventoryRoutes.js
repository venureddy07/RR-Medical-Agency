import express from 'express';
import { 
  getExpiryAlerts, 
  getLowStock, 
  getOutOfStock, 
  getStockMovements,
  getBatchesByMedicine,
  addBatch,
  deactivateBatch
} from '../controllers/inventoryController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

// Access permissions: restricted to administrative/inventory staff roles
router.use(protect);
router.use(authorize('SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER'));

router.get('/expiry-alerts', getExpiryAlerts);
router.get('/low-stock', getLowStock);
router.get('/out-of-stock', getOutOfStock);
router.get('/movements', getStockMovements);

router.get('/batches/:medicineId', getBatchesByMedicine);
router.post(
  '/batches',
  validateBody([
    'medicineId',
    'batchNumber',
    'quantity',
    'manufacturingDate',
    'expiryDate',
    'purchaseDate',
    'purchasePrice'
  ]),
  addBatch
);
router.delete('/batches/:id', deactivateBatch);

export default router;
