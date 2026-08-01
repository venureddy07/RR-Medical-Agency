import db from '../config/database.js';

// 1. GET /api/offers
export const getAppliedOffers = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT oo.*, m.medicine_name, m.brand_name, m.pack_type 
      FROM order_offers oo
      JOIN medicines m ON oo.medicine_id = m.medicine_id
      ORDER BY oo.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

// 2. GET /api/offers/config
export const getOffersConfig = async (req, res, next) => {
  try {
    const [rows] = await db.query("SELECT * FROM offers_config ORDER BY priority DESC, created_at DESC");
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

// 3. POST /api/offers/config
export const createOfferConfig = async (req, res, next) => {
  try {
    const { 
      title, offer_type, rule_type, buy_medicine_id, buy_qty, 
      spend_amount, free_medicine_id, free_qty, priority, start_date, end_date,
      description, customer_type, customer_id
    } = req.body;

    const created_by = req.user?.staff_id || null;

    const [result] = await db.query(
      `INSERT INTO offers_config (
        title, offer_type, rule_type, buy_medicine_id, buy_qty, 
        spend_amount, free_medicine_id, free_qty, priority, start_date, end_date, created_by,
        description, customer_type, customer_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title, offer_type || 'AUTOMATIC', rule_type, buy_medicine_id || null, buy_qty || null, 
        spend_amount || null, free_medicine_id || null, free_qty || null, priority || 1, start_date || null, end_date || null, created_by,
        description || null, customer_type || null, customer_id || null
      ]
    );

    res.status(201).json({ message: 'Offer config created successfully.', offerConfigId: result.insertId });
  } catch (error) {
    next(error);
  }
};

// 4. PUT /api/offers/config/:id
export const updateOfferConfig = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { 
      title, offer_type, rule_type, buy_medicine_id, buy_qty, 
      spend_amount, free_medicine_id, free_qty, priority, start_date, end_date, status,
      description, customer_type, customer_id
    } = req.body;

    await db.query(
      `UPDATE offers_config SET 
        title = ?, offer_type = ?, rule_type = ?, buy_medicine_id = ?, buy_qty = ?, 
        spend_amount = ?, free_medicine_id = ?, free_qty = ?, priority = ?, 
        start_date = ?, end_date = ?, status = ?,
        description = ?, customer_type = ?, customer_id = ?
       WHERE offer_config_id = ?`,
      [
        title, offer_type, rule_type, buy_medicine_id || null, buy_qty || null, 
        spend_amount || null, free_medicine_id || null, free_qty || null, priority || 1, 
        start_date || null, end_date || null, status || 'ACTIVE',
        description || null, customer_type || null, customer_id || null, id
      ]
    );

    res.json({ message: 'Offer config updated successfully.' });
  } catch (error) {
    next(error);
  }
};

// 5. PATCH /api/offers/config/:id/status
export const updateOfferConfigStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'ACTIVE' or 'INACTIVE'

    if (!['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    await db.query("UPDATE offers_config SET status = ? WHERE offer_config_id = ?", [status, id]);
    res.json({ message: 'Offer config status updated successfully.' });
  } catch (error) {
    next(error);
  }
};

// 6. GET /api/offers/customer-kpis/:customerId
export const getCustomerKPIs = async (req, res, next) => {
  try {
    const { customerId } = req.params;

    // Fetch customer details
    const [custRows] = await db.query(
      "SELECT created_at, credit_limit, outstanding_balance FROM customers WHERE customer_id = ?",
      [customerId]
    );

    if (custRows.length === 0) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    // 1. Customer Since
    const customerSince = custRows[0].created_at;

    // 2. Credit Limit
    const creditLimit = parseFloat(custRows[0].credit_limit || 0.00);

    // 3. Outstanding Balance
    const outstandingAmount = parseFloat(custRows[0].outstanding_balance || 0.00);

    // 4. Lifetime purchases & total completed orders
    const [salesRows] = await db.query(
      `SELECT COALESCE(SUM(total_amount), 0) as totalPurchases, COUNT(*) as completedCount 
       FROM orders WHERE customer_id = ? AND status = 'DELIVERED'`,
      [customerId]
    );
    const lifetimePurchase = parseFloat(salesRows[0].totalPurchases || 0.00);
    const totalOrders = parseInt(salesRows[0].completedCount || 0);

    // 5. Payment Rating (calculated dynamically based on overdue alerts, let's say: starts at 5, drops for overdue bills)
    const [overdueRows] = await db.query(
      `SELECT COUNT(*) as overdueCount FROM invoices 
       WHERE customer_id = ? AND payment_status = 'OVERDUE'`,
      [customerId]
    );
    const overdueBills = parseInt(overdueRows[0].overdueCount || 0);
    const paymentRating = Math.max(1, 5 - overdueBills);

    // 6. Last Purchase Date
    const [lastPurchaseRows] = await db.query(
      "SELECT order_date FROM orders WHERE customer_id = ? AND status = 'DELIVERED' ORDER BY order_date DESC LIMIT 1",
      [customerId]
    );
    const lastPurchaseDate = lastPurchaseRows.length > 0 ? lastPurchaseRows[0].order_date : null;

    // 7. Previous Offers Received (Complimentary products count)
    const [offersRows] = await db.query(
      `SELECT COALESCE(SUM(quantity), 0) as count 
       FROM order_offers oo
       JOIN orders o ON oo.order_id = o.order_id
       WHERE o.customer_id = ?`,
      [customerId]
    );
    const previousOffersReceived = parseInt(offersRows[0].count || 0);

    res.json({
      customerSince,
      lifetimePurchase,
      totalOrders,
      outstandingAmount,
      creditLimit,
      paymentRating,
      lastPurchaseDate,
      previousOffersReceived
    });
  } catch (error) {
    next(error);
  }
};

// 7. POST /api/offers/apply
export const applyOffer = async (req, res, next) => {
  try {
    const { orderId, offerConfigId, medicineId, quantity, reason, notes } = req.body;
    const applied_by = req.user?.staff_id || req.user?.user_id || null;

    // 1. Verify order exists and retrieve status
    const [orderRows] = await db.query("SELECT status FROM orders WHERE order_id = ?", [orderId]);
    if (orderRows.length === 0) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    // 2. Only allow manual offers while order status is NEW
    if (orderRows[0].status !== 'NEW') {
      return res.status(400).json({ message: 'Offers can only be added while order status is NEW.' });
    }

    // 3. Verify medicine exists
    const [medRows] = await db.query("SELECT purchase_price, total_stock, pack_size FROM medicines WHERE medicine_id = ?", [medicineId]);
    if (medRows.length === 0) {
      return res.status(404).json({ message: 'Medicine not found.' });
    }
    const medicine = medRows[0];

    // 4. Quantity must be >= 1
    const qty = parseInt(quantity);
    if (isNaN(qty) || qty < 1) {
      return res.status(400).json({ message: 'Quantity must be at least 1.' });
    }

    // 5. Verify sufficient available stock (excluding already reserved stock for other orders)
    const packSize = parseInt(medicine.pack_size) || 20;
    const stripsRequested = qty * packSize;

    // Calculate reserved stock
    const [reservedRows] = await db.query(
      `SELECT COALESCE(SUM(CASE WHEN oi.buy_by = 'STRIP' THEN oi.quantity ELSE oi.quantity * ? END), 0) as reserved 
       FROM order_items oi 
       JOIN orders o ON oi.order_id = o.order_id 
       WHERE oi.medicine_id = ? AND o.status IN ('NEW', 'ACCEPTED', 'PROCESSING', 'PACKED', 'DISPATCHED')`,
      [packSize, medicineId]
    );
    const reservedStock = parseInt(reservedRows[0].reserved || 0);
    const availableStock = Math.max(0, parseInt(medicine.total_stock || 0) - reservedStock);

    if (stripsRequested > availableStock) {
      return res.status(400).json({ message: `Insufficient stock available (${availableStock} strips available).` });
    }

    // 6. Calculate estimated cost using medicine purchase price
    const purchaseCost = parseFloat(medicine.purchase_price || 0.00);
    const estimated_cost = purchaseCost * qty;

    // 7. Insert complimentary product into order_offers (offer_config_id is null for manual, set otherwise for automatic)
    const [result] = await db.query(
      `INSERT INTO order_offers (order_id, offer_config_id, medicine_id, quantity, estimated_cost, reason, notes, applied_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderId, offerConfigId || null, medicineId, qty, estimated_cost, reason, notes || null, applied_by]
    );

    // Fetch the newly created offer details to return to the frontend
    const [newOfferRows] = await db.query(`
      SELECT oo.*, m.medicine_name 
      FROM order_offers oo
      JOIN medicines m ON oo.medicine_id = m.medicine_id
      WHERE oo.order_offer_id = ?
    `, [result.insertId]);

    res.status(201).json({ 
      message: 'Complimentary product added successfully.', 
      orderOfferId: result.insertId,
      offer: newOfferRows[0] 
    });
  } catch (error) {
    next(error);
  }
};

// 7b. GET /api/offers/active
export const getActiveOffersForCustomer = async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    
    // Fetch active campaigns within validity dates and exclude company internal metrics
    const [rows] = await db.query(`
      SELECT 
        oc.offer_config_id,
        oc.title,
        oc.rule_type,
        oc.buy_qty,
        oc.spend_amount,
        oc.free_qty,
        oc.start_date,
        oc.end_date,
        oc.description,
        oc.customer_type,
        m_free.medicine_name as free_medicine_name,
        m_buy.medicine_name as buy_medicine_name
      FROM offers_config oc
      LEFT JOIN medicines m_free ON oc.free_medicine_id = m_free.medicine_id
      LEFT JOIN medicines m_buy ON oc.buy_medicine_id = m_buy.medicine_id
      WHERE oc.status = 'ACTIVE'
        AND (oc.start_date IS NULL OR oc.start_date <= ?)
        AND (oc.end_date IS NULL OR oc.end_date >= ?)
      ORDER BY oc.priority DESC, oc.created_at DESC
    `, [today, today]);

    res.json(rows);
  } catch (error) {
    next(error);
  }
};

// 8. DELETE /api/offers/remove/:offerId
export const removeAppliedOffer = async (req, res, next) => {
  try {
    const { offerId } = req.params;
    await db.query("DELETE FROM order_offers WHERE order_offer_id = ?", [offerId]);
    res.json({ message: 'Applied offer removed successfully.' });
  } catch (error) {
    next(error);
  }
};

// 9. GET /api/offers/report
export const getOffersReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    let whereClause = "1=1";
    const params = [];
    if (startDate) {
      whereClause += " AND DATE(oo.created_at) >= ?";
      params.push(startDate);
    }
    if (endDate) {
      whereClause += " AND DATE(oo.created_at) <= ?";
      params.push(endDate);
    }

    // 1. Costs metrics
    const [todayRows] = await db.query(
      "SELECT COALESCE(SUM(estimated_cost), 0) as cost FROM order_offers WHERE DATE(created_at) = CURDATE()"
    );
    const [monthRows] = await db.query(
      "SELECT COALESCE(SUM(estimated_cost), 0) as cost FROM order_offers WHERE MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())"
    );
    const [yearRows] = await db.query(
      "SELECT COALESCE(SUM(estimated_cost), 0) as cost FROM order_offers WHERE YEAR(created_at) = YEAR(CURDATE())"
    );
    const [totalRows] = await db.query(
      "SELECT COUNT(*) as count FROM order_offers"
    );

    // 2. Top loyal customers (highest sum of estimated costs)
    const [customerWise] = await db.query(`
      SELECT c.business_name, COUNT(oo.order_offer_id) as count, SUM(oo.estimated_cost) as totalCost
      FROM order_offers oo
      JOIN orders o ON oo.order_id = o.order_id
      JOIN customers c ON o.customer_id = c.customer_id
      WHERE ${whereClause}
      GROUP BY c.customer_id
      ORDER BY totalCost DESC
      LIMIT 10
    `, params);

    // 3. Top complimentary products (highest sum of quantities)
    const [medicineWise] = await db.query(`
      SELECT m.medicine_name, SUM(oo.quantity) as totalQty, SUM(oo.estimated_cost) as totalCost
      FROM order_offers oo
      JOIN medicines m ON oo.medicine_id = m.medicine_id
      WHERE ${whereClause}
      GROUP BY oo.medicine_id
      ORDER BY totalQty DESC
      LIMIT 10
    `, params);

    // 4. Complete logs
    const [offersLog] = await db.query(`
      SELECT 
        oo.order_offer_id, 
        oo.order_id, 
        oo.quantity, 
        oo.estimated_cost, 
        oo.reason, 
        oo.notes, 
        oo.created_at,
        oo.offer_config_id,
        m.medicine_name,
        c.business_name,
        s.staff_name as applied_by_name,
        oc.rule_type
      FROM order_offers oo
      JOIN medicines m ON oo.medicine_id = m.medicine_id
      JOIN orders o ON oo.order_id = o.order_id
      JOIN customers c ON o.customer_id = c.customer_id
      LEFT JOIN staff s ON oo.applied_by = s.staff_id
      LEFT JOIN offers_config oc ON oo.offer_config_id = oc.offer_config_id
      WHERE ${whereClause}
      ORDER BY oo.created_at DESC
    `, params);

    res.json({
      kpis: {
        todayCost: parseFloat(todayRows[0].cost || 0.00),
        monthlyCost: parseFloat(monthRows[0].cost || 0.00),
        yearlyCost: parseFloat(yearRows[0].cost || 0.00),
        totalCount: parseInt(totalRows[0].count || 0)
      },
      customerWise,
      medicineWise,
      offersLog
    });
  } catch (error) {
    next(error);
  }
};

export const getMedicineStockStatus = async (req, res, next) => {
  try {
    const { medicineId } = req.params;

    // Get current stock
    const [medRows] = await db.query(
      "SELECT total_stock, pack_size FROM medicines WHERE medicine_id = ?",
      [medicineId]
    );

    if (medRows.length === 0) {
      return res.status(404).json({ message: 'Medicine not found.' });
    }

    const currentStock = parseInt(medRows[0].total_stock || 0);
    const packSize = parseInt(medRows[0].pack_size || 20);

    // Get reserved stock
    const [reservedRows] = await db.query(
      `SELECT COALESCE(SUM(CASE WHEN oi.buy_by = 'STRIP' THEN oi.quantity ELSE oi.quantity * ? END), 0) as reserved 
       FROM order_items oi 
       JOIN orders o ON oi.order_id = o.order_id 
       WHERE oi.medicine_id = ? AND o.status IN ('NEW', 'ACCEPTED', 'PROCESSING', 'PACKED', 'DISPATCHED')`,
      [packSize, medicineId]
    );

    const reservedStock = parseInt(reservedRows[0].reserved || 0);
    const availableStock = Math.max(0, currentStock - reservedStock);

    res.json({
      currentStock,
      reservedStock,
      availableStock
    });
  } catch (error) {
    next(error);
  }
};
