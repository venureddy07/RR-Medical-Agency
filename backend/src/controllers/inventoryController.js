import db from '../config/database.js';
import expiryService from '../services/expiryService.js';
import activityLogService from '../services/activityLogService.js';

export const getExpiryAlerts = async (req, res, next) => {
  try {
    // Calculates alerts using the manual MinHeap sorting inside expiryService
    const alerts = await expiryService.getExpiryAlerts();
    res.json(alerts);
  } catch (error) {
    next(error);
  }
};

export const getLowStock = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT medicine_id, medicine_name, brand_name, manufacturer, category, 
              total_stock, minimum_stock_level, status 
       FROM medicines 
       WHERE status = 'LOW STOCK' OR (total_stock <= minimum_stock_level AND status != 'INACTIVE')
       ORDER BY total_stock ASC`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getOutOfStock = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT medicine_id, medicine_name, brand_name, manufacturer, category, 
              total_stock, status 
       FROM medicines 
       WHERE total_stock = 0 AND status != 'INACTIVE'
       ORDER BY medicine_name ASC`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getStockMovements = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT sm.*, m.medicine_name, m.brand_name, b.batch_number 
       FROM stock_movements sm
       JOIN medicines m ON sm.medicine_id = m.medicine_id
       JOIN batches b ON sm.batch_id = b.batch_id
       ORDER BY sm.created_at DESC 
       LIMIT 100`
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getBatchesByMedicine = async (req, res, next) => {
  try {
    const { medicineId } = req.params;
    const [rows] = await db.query(
      'SELECT * FROM batches WHERE medicine_id = ? AND status = "ACTIVE" ORDER BY expiry_date ASC',
      [medicineId]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const addBatch = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const {
      medicineId,
      batchNumber,
      quantity,
      manufacturingDate,
      expiryDate,
      purchaseDate,
      purchasePrice
    } = req.body;

    // Check if batch number already exists for this medicine
    const [existing] = await connection.query(
      'SELECT batch_id FROM batches WHERE medicine_id = ? AND batch_number = ?',
      [medicineId, batchNumber]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(400).json({ message: `Batch number '${batchNumber}' already exists for this medicine.` });
    }

    // Insert batch
    const [batchResult] = await connection.query(
      `INSERT INTO batches (medicine_id, batch_number, quantity, reserved_quantity, manufacturing_date, expiry_date, purchase_date, purchase_price, status) 
       VALUES (?, ?, ?, 0, ?, ?, ?, ?, 'ACTIVE')`,
      [medicineId, batchNumber, quantity, manufacturingDate, expiryDate, purchaseDate, purchasePrice]
    );

    const batchId = batchResult.insertId;

    // Insert stock movement record
    await connection.query(
      `INSERT INTO stock_movements (medicine_id, batch_id, movement_type, quantity, previous_stock, new_stock, performed_by) 
       VALUES (?, ?, 'STOCK_IN', ?, 0, ?, ?)`,
      [medicineId, batchId, quantity, quantity, req.user.email || 'INVENTORY_MANAGER']
    );

    // Recalculate medicine total stock and status
    const today = new Date().toISOString().slice(0, 10);
    const [stockRows] = await connection.query(
      `SELECT COALESCE(SUM(quantity), 0) as total 
       FROM batches 
       WHERE medicine_id = ? AND status = 'ACTIVE' AND expiry_date > ?`,
      [medicineId, today]
    );
    const newTotalStock = stockRows[0].total;

    const [medRows] = await connection.query(
      'SELECT minimum_stock_level FROM medicines WHERE medicine_id = ?',
      [medicineId]
    );
    const minStock = medRows[0]?.minimum_stock_level || 50;

    let newStatus = 'AVAILABLE';
    if (newTotalStock === 0) {
      newStatus = 'OUT OF STOCK';
    } else if (newTotalStock <= minStock) {
      newStatus = 'LOW STOCK';
    }

    await connection.query(
      'UPDATE medicines SET total_stock = ?, status = ? WHERE medicine_id = ?',
      [newTotalStock, newStatus, medicineId]
    );

    await activityLogService.log(
      req,
      'Inventory',
      'Stock Updated',
      medicineId,
      `Added batch ${batchNumber} with quantity ${quantity} packs`
    );

    await connection.commit();
    res.status(201).json({ message: 'Batch added and stock updated successfully.', batchId });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const deactivateBatch = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;

    // Get batch details
    const [batchRows] = await connection.query(
      'SELECT medicine_id, quantity, batch_number FROM batches WHERE batch_id = ?',
      [id]
    );

    if (batchRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Batch not found.' });
    }

    const batch = batchRows[0];

    // Deactivate batch
    await connection.query(
      'UPDATE batches SET status = "DEACTIVATED", quantity = 0 WHERE batch_id = ?',
      [id]
    );

    // Insert stock movement record representing deactivation/loss
    if (batch.quantity > 0) {
      await connection.query(
        `INSERT INTO stock_movements (medicine_id, batch_id, movement_type, quantity, previous_stock, new_stock, performed_by) 
         VALUES (?, ?, 'MANUAL_ADJUSTMENT', ?, ?, 0, ?)`,
        [batch.medicine_id, id, batch.quantity, batch.quantity, req.user.email || 'SYSTEM']
      );
    }

    // Recalculate medicine total stock
    const today = new Date().toISOString().slice(0, 10);
    const [stockRows] = await connection.query(
      `SELECT COALESCE(SUM(quantity), 0) as total 
       FROM batches 
       WHERE medicine_id = ? AND status = 'ACTIVE' AND expiry_date > ?`,
      [batch.medicine_id, today]
    );
    const newTotalStock = stockRows[0].total;

    const [medRows] = await connection.query(
      'SELECT minimum_stock_level FROM medicines WHERE medicine_id = ?',
      [batch.medicine_id]
    );
    const minStock = medRows[0]?.minimum_stock_level || 50;

    let newStatus = 'AVAILABLE';
    if (newTotalStock === 0) {
      newStatus = 'OUT OF STOCK';
    } else if (newTotalStock <= minStock) {
      newStatus = 'LOW STOCK';
    }

    await connection.query(
      'UPDATE medicines SET total_stock = ?, status = ? WHERE medicine_id = ?',
      [newTotalStock, newStatus, batch.medicine_id]
    );

    await activityLogService.log(
      req,
      'Inventory',
      'Stock Updated',
      batch.medicine_id,
      `Deactivated batch ${batch.batch_number} (reset quantity to 0)`
    );

    await connection.commit();
    res.json({ message: `Batch ${batch.batch_number} deactivated successfully.` });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};
