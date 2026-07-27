import express from 'express';
import { 
  getAllMedicines, 
  getAutocomplete, 
  getMedicineById, 
  addMedicine, 
  updateMedicine, 
  deleteMedicine 
} from '../controllers/medicineController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';
import validateBody from '../middleware/validationMiddleware.js';

const router = express.Router();

// Autocomplete is accessible by all authenticated users
router.get('/autocomplete', protect, getAutocomplete);

// General viewing is accessible by all authenticated users
router.get('/', protect, getAllMedicines);
router.get('/:id', protect, getMedicineById);

// Modifications are restricted to ADMIN and INVENTORY_MANAGER
router.post(
  '/', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER'),
  validateBody([
    'medicineName',
    'brandName',
    'manufacturer',
    'category',
    'composition',
    'strength',
    'packType',
    'hsnCode',
    'gstPercentage',
    'purchasePrice',
    'wholesalePrice',
    'minimumOrderQuantity',
    'minimumStockLevel'
  ]),
  addMedicine
);

router.put(
  '/:id', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER'),
  validateBody([
    'medicineName',
    'brandName',
    'manufacturer',
    'category',
    'composition',
    'strength',
    'packType',
    'hsnCode',
    'gstPercentage',
    'purchasePrice',
    'wholesalePrice',
    'minimumOrderQuantity',
    'minimumStockLevel',
    'status'
  ]),
  updateMedicine
);

router.delete(
  '/:id', 
  protect, 
  authorize('SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER'),
  deleteMedicine
);

export default router;
