import db from '../config/database.js';
import { trieInstance, trieService } from '../services/trieService.js';
import activityLogService from '../services/activityLogService.js';

export const getAutocomplete = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.trim() === '') {
      return res.json([]);
    }

    // Retrieve suggestions using the manually implemented Trie
    const suggestions = trieInstance.getSuggestions(q, 10);
    res.json(suggestions);
  } catch (error) {
    next(error);
  }
};

export const getAllMedicines = async (req, res, next) => {
  try {
    const { category, status, search } = req.query;
    
    // If a search query is provided, we can filter using the Trie first
    if (search && search.trim().length > 0) {
      let filtered = trieInstance.getSuggestions(search, 100);
      
      // Filter the suggestions in-memory by category/status if requested
      if (category && category !== 'All') {
        filtered = filtered.filter(m => m.category === category);
      }
      if (status) {
        filtered = filtered.filter(m => m.status === status);
      }
      return res.json(filtered);
    }

    // Otherwise, fetch from DB
    let query = 'SELECT * FROM medicines WHERE status != "INACTIVE"';
    const params = [];

    if (category && category !== 'All') {
      query += ' AND category = ?';
      params.push(category);
    }

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY medicine_name ASC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getMedicineById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [medRows] = await db.query(
      'SELECT * FROM medicines WHERE medicine_id = ? AND status != "INACTIVE"',
      [id]
    );

    if (medRows.length === 0) {
      return res.status(404).json({ message: 'Medicine not found.' });
    }

    // Also fetch associated active batches for detailed view
    const [batches] = await db.query(
      'SELECT * FROM batches WHERE medicine_id = ? AND status = "ACTIVE" ORDER BY expiry_date ASC',
      [id]
    );

    res.json({
      ...medRows[0],
      batches
    });
  } catch (error) {
    next(error);
  }
};

export const addMedicine = async (req, res, next) => {
  try {
    const {
      medicineName,
      brandName,
      manufacturer,
      category,
      composition,
      strength,
      packType,
      hsnCode,
      gstPercentage,
      purchasePrice,
      wholesalePrice,
      minimumOrderQuantity,
      minimumStockLevel,
      packSize,
      unitsPerStrip,
      purchasePriceStrip,
      sellingPriceStrip
    } = req.body;

    const pSize = parseInt(packSize) || 20;
    const uStrip = parseInt(unitsPerStrip) || 15;
    const totUnits = pSize * uStrip;
    const purPrice = parseFloat(purchasePrice) || 0.00;
    const sellPrice = parseFloat(wholesalePrice) || 0.00;
    const purPriceStrip = parseFloat(purchasePriceStrip) || (pSize > 0 ? parseFloat((purPrice / pSize).toFixed(2)) : 0.00);
    const sellPriceStrip = parseFloat(sellingPriceStrip) || (pSize > 0 ? parseFloat((sellPrice / pSize).toFixed(2)) : 0.00);
    const profPack = parseFloat((sellPrice - purPrice).toFixed(2));
    const profStrip = parseFloat((sellPriceStrip - purPriceStrip).toFixed(2));

    const [result] = await db.query(
      `INSERT INTO medicines (
        medicine_name, brand_name, manufacturer, category, composition, strength, pack_type, hsn_code, gst_percentage, 
        purchase_price, wholesale_price, minimum_order_quantity, minimum_stock_level, total_stock, status,
        pack_size, units_per_strip, total_units, purchase_price_strip, selling_price_strip, profit_per_pack, profit_per_strip
      ) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'OUT OF STOCK', ?, ?, ?, ?, ?, ?, ?)`,
      [
        medicineName, brandName, manufacturer, category, composition, strength, packType, hsnCode, gstPercentage, 
        purchasePrice, wholesalePrice, minimumOrderQuantity, minimumStockLevel,
        pSize, uStrip, totUnits, purPriceStrip, sellPriceStrip, profPack, profStrip
      ]
    );

    const newMedId = result.insertId;

    // Fetch the inserted medicine to add to the Trie
    const [inserted] = await db.query(
      'SELECT * FROM medicines WHERE medicine_id = ?',
      [newMedId]
    );

    const newMedicine = inserted[0];
    trieService.insertMedicine(newMedicine);

    await activityLogService.log(
      req,
      'Inventory',
      'Medicine Added',
      newMedId,
      `Medicine added: ${medicineName} (${brandName})`
    );

    res.status(201).json({
      message: 'Medicine added successfully.',
      medicine: newMedicine
    });
  } catch (error) {
    next(error);
  }
};

export const updateMedicine = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      medicineName,
      brandName,
      manufacturer,
      category,
      composition,
      strength,
      packType,
      hsnCode,
      gstPercentage,
      purchasePrice,
      wholesalePrice,
      minimumOrderQuantity,
      minimumStockLevel,
      status,
      packSize,
      unitsPerStrip,
      purchasePriceStrip,
      sellingPriceStrip
    } = req.body;

    const pSize = parseInt(packSize) || 20;
    const uStrip = parseInt(unitsPerStrip) || 15;
    const totUnits = pSize * uStrip;
    const purPrice = parseFloat(purchasePrice) || 0.00;
    const sellPrice = parseFloat(wholesalePrice) || 0.00;
    const purPriceStrip = parseFloat(purchasePriceStrip) || (pSize > 0 ? parseFloat((purPrice / pSize).toFixed(2)) : 0.00);
    const sellPriceStrip = parseFloat(sellingPriceStrip) || (pSize > 0 ? parseFloat((sellPrice / pSize).toFixed(2)) : 0.00);
    const profPack = parseFloat((sellPrice - purPrice).toFixed(2));
    const profStrip = parseFloat((sellPriceStrip - purPriceStrip).toFixed(2));

    await db.query(
      `UPDATE medicines 
       SET medicine_name = ?, brand_name = ?, manufacturer = ?, category = ?, composition = ?, strength = ?, 
           pack_type = ?, hsn_code = ?, gst_percentage = ?, purchase_price = ?, wholesale_price = ?, 
           minimum_order_quantity = ?, minimum_stock_level = ?, status = ?,
           pack_size = ?, units_per_strip = ?, total_units = ?, purchase_price_strip = ?, selling_price_strip = ?,
           profit_per_pack = ?, profit_per_strip = ?
       WHERE medicine_id = ?`,
      [
        medicineName, brandName, manufacturer, category, composition, strength, 
        packType, hsnCode, gstPercentage, purchasePrice, wholesalePrice, 
        minimumOrderQuantity, minimumStockLevel, status,
        pSize, uStrip, totUnits, purPriceStrip, sellPriceStrip, profPack, profStrip,
        id
      ]
    );

    // Re-initialize the Trie to reflect edits
    await trieService.initializeTrie();

    await activityLogService.log(
      req,
      'Inventory',
      'Medicine Updated',
      id,
      `Medicine updated: ${medicineName} (${brandName})`
    );

    res.json({ message: 'Medicine updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const deleteMedicine = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Perform soft delete (set status to INACTIVE) so we do not break references to orders
    await db.query(
      'UPDATE medicines SET status = "INACTIVE" WHERE medicine_id = ?',
      [id]
    );

    // Re-initialize the Trie to exclude the deleted medicine
    await trieService.initializeTrie();

    await activityLogService.log(
      req,
      'Inventory',
      'Deactivate',
      id,
      `Medicine soft-deleted/deactivated: ID ${id}`
    );

    res.json({ message: 'Medicine deactivated successfully (soft-deleted).' });
  } catch (error) {
    next(error);
  }
};
