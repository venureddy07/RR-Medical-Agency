import db from '../config/database.js';

export const getOffersConfig = async (req, res, next) => {
  try {
    const [configs] = await db.query(
      `SELECT oc.*, m1.medicine_name as buy_medicine_name, m2.medicine_name as free_medicine_name 
       FROM offers_config oc 
       LEFT JOIN medicines m1 ON oc.buy_medicine_id = m1.medicine_id 
       JOIN medicines m2 ON oc.free_medicine_id = m2.medicine_id 
       ORDER BY oc.created_at DESC`
    );
    res.json(configs);
  } catch (error) {
    next(error);
  }
};

export const createOfferConfig = async (req, res, next) => {
  try {
    const { title, ruleType, buyMedicineId, buyQty, spendAmount, freeMedicineId, freeQty } = req.body;
    await db.query(
      `INSERT INTO offers_config (title, rule_type, buy_medicine_id, buy_qty, spend_amount, free_medicine_id, free_qty)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title, ruleType, buyMedicineId || null, buyQty || null, spendAmount || null, freeMedicineId, freeQty]
    );
    res.json({ message: 'Offer configuration created successfully.' });
  } catch (error) {
    next(error);
  }
};

export const updateOfferConfig = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, ruleType, buyMedicineId, buyQty, spendAmount, freeMedicineId, freeQty, isActive } = req.body;
    await db.query(
      `UPDATE offers_config 
       SET title = ?, rule_type = ?, buy_medicine_id = ?, buy_qty = ?, spend_amount = ?, free_medicine_id = ?, free_qty = ?, is_active = ?
       WHERE offer_config_id = ?`,
      [title, ruleType, buyMedicineId || null, buyQty || null, spendAmount || null, freeMedicineId, freeQty, isActive, id]
    );
    res.json({ message: 'Offer configuration updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const deleteOfferConfig = async (req, res, next) => {
  try {
    const { id } = req.params;
    await db.query("DELETE FROM offers_config WHERE offer_config_id = ?", [id]);
    res.json({ message: 'Offer configuration deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

export const getCustomerKPIs = async (req, res, next) => {
  try {
    const { customerId } = req.params;

    // Fetch customer info
    const [custRows] = await db.query(
      `SELECT created_at, customer_type, credit_limit, payment_rating, business_name, contact_person
       FROM customers 
       WHERE customer_id = ?`,
      [customerId]
    );

    if (custRows.length === 0) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    const customer = custRows[0];

    // Fetch lifetime purchase and total orders count
    const [orderStats] = await db.query(
      `SELECT 
         COUNT(*) as totalOrders,
         COALESCE(SUM(total_amount), 0) as lifetimePurchase,
         MAX(order_date) as lastPurchaseDate
       FROM orders
       WHERE customer_id = ? AND status NOT IN ('REJECTED', 'CANCELLED')`,
      [customerId]
    );

    // Fetch outstanding amount from invoices
    const [invoiceStats] = await db.query(
      `SELECT COALESCE(SUM(balance_amount), 0) as outstandingAmount
       FROM invoices
       WHERE customer_id = ? AND status NOT IN ('Paid', 'Cancelled')`,
      [customerId]
    );

    // Fetch count of previous offers received
    const [offerStats] = await db.query(
      `SELECT COUNT(*) as previousOffersCount
       FROM order_offers oo
       JOIN orders o ON oo.order_id = o.order_id
       WHERE o.customer_id = ?`,
      [customerId]
    );

    res.json({
      customerSince: customer.created_at,
      customerCategory: customer.customer_type || 'REGULAR',
      lifetimePurchase: parseFloat(parseFloat(orderStats[0].lifetimePurchase).toFixed(2)),
      totalOrders: parseInt(orderStats[0].totalOrders || 0),
      outstandingAmount: parseFloat(parseFloat(invoiceStats[0].outstandingAmount).toFixed(2)),
      creditLimit: parseFloat(parseFloat(customer.credit_limit || 0).toFixed(2)),
      paymentRating: parseInt(customer.payment_rating || 5),
      lastPurchaseDate: orderStats[0].lastPurchaseDate || null,
      previousOffersReceived: parseInt(offerStats[0].previousOffersCount || 0)
    });
  } catch (error) {
    next(error);
  }
};

export const applyOffer = async (req, res, next) => {
  try {
    const { orderId, offerConfigId, offerType, medicineId, quantity, reason, notes } = req.body;

    // Validate order is in NEW status
    const [orders] = await db.query("SELECT status FROM orders WHERE order_id = ?", [orderId]);
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    if (orders[0].status !== 'NEW') {
      return res.status(400).json({ message: 'Offers can only be applied to NEW orders.' });
    }

    // Get purchase cost value to compute estimated cost
    const [meds] = await db.query("SELECT purchase_price FROM medicines WHERE medicine_id = ?", [medicineId]);
    if (meds.length === 0) {
      return res.status(404).json({ message: 'Medicine not found.' });
    }
    
    const purchaseCostVal = parseFloat(meds[0].purchase_price || 0.00);
    const estimatedCost = purchaseCostVal * parseInt(quantity);

    const appliedBy = req.user.staff_name || req.user.email || 'Admin';

    // Insert into order_offers
    await db.query(
      `INSERT INTO order_offers (order_id, offer_config_id, offer_type, medicine_id, quantity, estimated_cost, reason, notes, applied_by_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [orderId, offerConfigId || null, offerType || 'MANUAL', medicineId, quantity, estimatedCost, reason, notes || '', appliedBy]
    );

    res.json({ message: 'Offer applied to order successfully.' });
  } catch (error) {
    next(error);
  }
};

export const removeAppliedOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    await db.query("DELETE FROM order_offers WHERE order_offer_id = ?", [id]);
    res.json({ message: 'Applied offer removed successfully.' });
  } catch (error) {
    next(error);
  }
};

export const getOffersReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    let whereClause = '1=1';
    const params = [];
    if (startDate) {
      whereClause += ' AND oo.created_at >= ?';
      params.push(startDate);
    }
    if (endDate) {
      whereClause += ' AND oo.created_at <= ?';
      params.push(endDate);
    }

    // 1. KPI Cards
    const todayStr = new Date().toISOString().split('T')[0];
    const monthStartStr = new Date();
    monthStartStr.setDate(1);
    const monthStartStrVal = monthStartStr.toISOString().split('T')[0];
    const yearStartStr = new Date();
    yearStartStr.setMonth(0, 1);
    const yearStartStrVal = yearStartStr.toISOString().split('T')[0];

    const [kpiRows] = await db.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN DATE(oo.created_at) = ? THEN oo.estimated_cost ELSE 0 END), 0) as todayCost,
        COALESCE(SUM(CASE WHEN DATE(oo.created_at) >= ? THEN oo.estimated_cost ELSE 0 END), 0) as monthlyCost,
        COALESCE(SUM(CASE WHEN DATE(oo.created_at) >= ? THEN oo.estimated_cost ELSE 0 END), 0) as yearlyCost,
        COUNT(*) as totalCount
      FROM order_offers oo
    `, [todayStr, monthStartStrVal, yearStartStrVal]);

    // 2. Customer-wise list
    const [customerWise] = await db.query(`
      SELECT c.business_name, COUNT(oo.order_offer_id) as count, SUM(oo.estimated_cost) as totalCost
      FROM order_offers oo
      JOIN orders o ON oo.order_id = o.order_id
      JOIN customers c ON o.customer_id = c.customer_id
      WHERE ${whereClause}
      GROUP BY c.customer_id
      ORDER BY totalCost DESC
    `, params);

    // 3. Medicine-wise list
    const [medicineWise] = await db.query(`
      SELECT m.medicine_name, SUM(oo.quantity) as totalQty, SUM(oo.estimated_cost) as totalCost
      FROM order_offers oo
      JOIN medicines m ON oo.medicine_id = m.medicine_id
      WHERE ${whereClause}
      GROUP BY oo.medicine_id
      ORDER BY totalCost DESC
    `, params);

    // 4. Staff-wise list
    const [staffWise] = await db.query(`
      SELECT oo.applied_by_name, COUNT(oo.order_offer_id) as count, SUM(oo.estimated_cost) as totalCost
      FROM order_offers oo
      WHERE ${whereClause}
      GROUP BY oo.applied_by_name
      ORDER BY totalCost DESC
    `, params);

    // 5. Complete log list
    const [offersLog] = await db.query(`
      SELECT 
        oo.order_offer_id, 
        oo.order_id, 
        oo.offer_type, 
        oo.quantity, 
        oo.estimated_cost, 
        oo.reason, 
        oo.notes, 
        oo.applied_by_name, 
        oo.created_at,
        m.medicine_name,
        c.business_name
      FROM order_offers oo
      JOIN medicines m ON oo.medicine_id = m.medicine_id
      JOIN orders o ON oo.order_id = o.order_id
      JOIN customers c ON o.customer_id = c.customer_id
      WHERE ${whereClause}
      ORDER BY oo.created_at DESC
    `, params);

    res.json({
      kpis: kpiRows[0],
      customerWise,
      medicineWise,
      staffWise,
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
