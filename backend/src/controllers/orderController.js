import db from '../config/database.js';
import fefoService from '../services/fefoService.js';
import orderQueueService from '../services/orderQueueService.js';
import priorityOrderService from '../services/priorityOrderService.js';
import notificationService from '../services/notificationService.js';
import orderCalculationService from '../services/orderCalculationService.js';
import activityLogService from '../services/activityLogService.js';

export const placeOrder = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { items, notes } = req.body; // items: [{ medicine_id, quantity }]
    const customerId = req.user.customer_id;

    if (!items || items.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Cart is empty. Cannot place order.' });
    }    // Fetch customer details to check business type and verified status
    const [custRows] = await connection.query(
      'SELECT business_type, status, business_name, customer_type, default_discount_percentage, discount_enabled FROM customers WHERE customer_id = ?',
      [customerId]
    );
    if (custRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Customer account not found.' });
    }

    const customer = custRows[0];
    if (customer.status !== 'ACTIVE') {
      await connection.rollback();
      return res.status(403).json({ message: 'Your business account is not active. Cannot place orders.' });
    }

    // Set order priority based on operational business rules
    // 3 = Critical Hospital, 2 = Priority Hospital, 1 = Normal Shop/Pharmacy
    let priority = 1;
    if (customer.business_type === 'Hospital') {
      priority = 2; // Default hospital priority, admin can flag as 3 (Critical)
    }

    let subtotal = 0;
    let gstAmount = 0;
    const validatedItems = [];

    // Validate MOQ and stock limits for each item before placing
    for (const item of items) {
      const [medRows] = await connection.query(
        'SELECT * FROM medicines WHERE medicine_id = ? AND status != "INACTIVE" FOR UPDATE',
        [item.medicine_id]
      );

      if (medRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: `Medicine ID ${item.medicine_id} not found or deactivated.` });
      }

      const medicine = medRows[0];
      const buyBy = item.buy_by || 'PACK';
      const isStrip = buyBy === 'STRIP';
      const packSize = parseInt(medicine.pack_size) || 20;

      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        await connection.rollback();
        return res.status(400).json({ 
          message: `Quantity for medicine ID ${item.medicine_id} must be a valid positive integer.` 
        });
      }

      const totalStripsRequested = isStrip ? item.quantity : item.quantity * packSize;

      // Check current overall stock level (which is in Strips!)
      if (medicine.total_stock < totalStripsRequested) {
        await connection.rollback();
        return res.status(400).json({ 
          message: `Requested quantity for ${medicine.medicine_name} exceeds available stock.`
        });
      }

      const unitPrice = isStrip ? parseFloat(medicine.selling_price_strip) : parseFloat(medicine.wholesale_price);
      const purchasePriceVal = isStrip ? parseFloat(medicine.purchase_price_strip) : parseFloat(medicine.purchase_price);

      validatedItems.push({
        medicine_id: medicine.medicine_id,
        quantity: item.quantity,
        wholesale_price: unitPrice,
        gst_percentage: parseFloat(medicine.gst_percentage || 12.00),
        buy_by: buyBy,
        purchase_price: purchasePriceVal,
        total_strips: totalStripsRequested
      });
    }

    // Determine default customer discount
    let discountPercentage = 0;
    let discountType = 'NONE';
    if (customer.discount_enabled === 'YES') {
      discountPercentage = parseFloat(customer.default_discount_percentage) || 0;
      if (discountPercentage > 0) {
        discountType = 'CUSTOMER_DEFAULT';
      }
    }

    const calculated = orderCalculationService.calculateOrder(validatedItems, discountPercentage);

    // Calculate aggregated margins
    let totalPurchaseCost = 0;
    for (const item of calculated.items) {
      const itemPurchaseCost = item.quantity * item.purchase_price;
      totalPurchaseCost += itemPurchaseCost;
    }
    const orderGrossProfit = calculated.subtotal - totalPurchaseCost;
    const orderProfitPercentage = calculated.subtotal > 0 ? (orderGrossProfit / calculated.subtotal) * 100 : 0.00;

    // Insert order metadata
    const [orderResult] = await connection.query(
      `INSERT INTO orders (customer_id, subtotal, gst_amount, total_amount, priority, status, admin_notes, discount_percentage, discount_amount, discount_type, purchase_cost, gross_profit, profit_percentage) 
       VALUES (?, ?, ?, ?, ?, 'NEW', ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerId, calculated.subtotal, calculated.gst_amount, calculated.total_amount, priority, notes || '', 
        calculated.discount_percentage, calculated.discount_amount, discountType,
        totalPurchaseCost, orderGrossProfit, orderProfitPercentage
      ]
    );

    const orderId = orderResult.insertId;

    // Insert order items with margins
    for (const item of calculated.items) {
      const itemPurchaseCost = item.quantity * item.purchase_price;
      const itemGrossProfit = item.subtotal - itemPurchaseCost;
      const itemProfitPercentage = item.subtotal > 0 ? (itemGrossProfit / item.subtotal) * 100 : 0.00;

      await connection.query(
        `INSERT INTO order_items (order_id, medicine_id, quantity, unit_price, gst_percentage, subtotal, buy_by, purchase_cost, gross_profit, profit_percentage) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId, item.medicine_id, item.quantity, item.wholesale_price, item.gst_percentage, item.subtotal,
          item.buy_by, itemPurchaseCost, itemGrossProfit, itemProfitPercentage
        ]
      );
    }

    // Insert order timeline history
    await connection.query(
      `INSERT INTO order_status_history (order_id, status, notes, changed_by) 
       VALUES (?, 'NEW', 'Wholesale order placed successfully', ?)`,
      [orderId, customer.business_name]
    );

    // Notify admins
    await notificationService.createNotification(
      null, 
      'New Order Placed', 
      `${customer.business_name} has placed wholesale Order #${orderId} for ₹${calculated.total_amount.toFixed(2)}.`, 
      'INFO'
    );

    await activityLogService.log(
      req,
      'Orders',
      'Create',
      orderId,
      `Wholesale order placed for total ₹${calculated.total_amount.toFixed(2)}`
    );

    await connection.commit();

    res.status(201).json({
      message: 'Wholesale order placed successfully.',
      orderId,
      totalAmount: calculated.total_amount
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const getOrderQueues = async (req, res, next) => {
  try {
    const { type } = req.query; // 'fifo' or 'priority'
    
    if (type === 'fifo') {
      const result = await orderQueueService.getNormalOrderQueue();
      return res.json(result);
    } else {
      // Default to Priority queue
      const result = await priorityOrderService.getPriorityOrderQueue();
      return res.json(result);
    }
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [orders] = await db.query(
      `SELECT o.*, c.business_name, c.business_type, c.contact_person, c.phone, c.email, c.address, c.city, c.state, c.pin_code,
              c.customer_type, c.default_discount_percentage, c.discount_enabled,
              COALESCE(i.credit_period, c.credit_period) as credit_period,
              i.invoice_number, i.due_date,
              u.email as discount_applied_by_email
       FROM orders o
       JOIN customers c ON o.customer_id = c.customer_id
       LEFT JOIN users u ON o.discount_applied_by = u.user_id
       LEFT JOIN invoices i ON o.order_id = i.order_id
       WHERE o.order_id = ?`,
      [id]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    // Check ownership if user is customer
    if (req.user.role === 'USER' && orders[0].customer_id !== req.user.customer_id) {
      return res.status(403).json({ message: 'Forbidden: Access denied to this order.' });
    }

    // Fetch order items with medicine details
    const [items] = await db.query(
      `SELECT oi.*, m.medicine_name, m.brand_name, m.manufacturer, m.pack_type, m.total_stock
       FROM order_items oi
       JOIN medicines m ON oi.medicine_id = m.medicine_id
       WHERE oi.order_id = ?`,
      [id]
    );

    // Fetch batch allocations if order is accepted/processing/delivered
    const [allocations] = await db.query(
      `SELECT ba.*, b.batch_number, b.expiry_date, oi.medicine_id
       FROM batch_allocations ba
       JOIN order_items oi ON ba.order_item_id = oi.order_item_id
       JOIN batches b ON ba.batch_id = b.batch_id
       WHERE oi.order_id = ?`,
      [id]
    );

    // Fetch status history timeline
    const [timeline] = await db.query(
      'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC',
      [id]
    );

    // Fetch associated delivery if it exists
    const [delivery] = await db.query(
      'SELECT d.*, s.staff_name as delivery_staff_name FROM deliveries d LEFT JOIN staff s ON d.assigned_staff_id = s.staff_id WHERE d.order_id = ?',
      [id]
    );

    // Fetch applied offers if they exist
    const [offers] = await db.query(
      `SELECT oo.*, m.medicine_name, s.staff_name as applied_by_name
       FROM order_offers oo
       JOIN medicines m ON oo.medicine_id = m.medicine_id
       LEFT JOIN staff s ON oo.applied_by = s.staff_id
       WHERE oo.order_id = ?`,
      [id]
    );

    res.json({
      order: orders[0],
      items,
      allocations,
      timeline,
      delivery: delivery[0] || null,
      offers
    });
  } catch (error) {
    next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const customerId = req.user.customer_id;
    const [rows] = await db.query(
      'SELECT * FROM orders WHERE customer_id = ? ORDER BY order_date DESC',
      [customerId]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const acceptOrder = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { priority, discountPercentage, creditPeriod } = req.body;

// Validate optional invoice credit period.
// 0 = payment due immediately.
// If not supplied, customer's default credit period will be used.
let selectedCreditPeriod = null;

if (creditPeriod !== undefined && creditPeriod !== null && creditPeriod !== '') {
  selectedCreditPeriod = parseInt(creditPeriod, 10);

  if (
    Number.isNaN(selectedCreditPeriod) ||
    selectedCreditPeriod < 0 ||
    selectedCreditPeriod > 365
  ) {
    await connection.rollback();
    return res.status(400).json({
      message: 'Credit period must be between 0 and 365 days.'
    });
  }
}

    // Fetch order details
    const [orders] = await connection.query(
      'SELECT * FROM orders WHERE order_id = ? AND status = "NEW" FOR UPDATE',
      [id]
    );

    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found or is not in NEW status.' });
    }

    const order = orders[0];

    // If admin set priority level, update it
    if (priority) {
      await connection.query('UPDATE orders SET priority = ? WHERE order_id = ?', [priority, id]);
    }

    // Fetch order items with prices and tax details
    const [items] = await connection.query(
      'SELECT order_item_id, medicine_id, quantity, unit_price as wholesale_price, gst_percentage, buy_by FROM order_items WHERE order_id = ?',
      [id]
    );

    const performUser = req.user.email || 'ADMIN';

    // Apply FEFO stock allocation for each medicine ordered
    for (const item of items) {
      const [meds] = await connection.query("SELECT pack_size FROM medicines WHERE medicine_id = ?", [item.medicine_id]);
      const packSize = meds.length > 0 ? (meds[0].pack_size || 20) : 20;
      
      const isStrip = item.buy_by === 'STRIP';
      const stripsToAllocate = isStrip ? item.quantity : item.quantity * packSize;

      await fefoService.allocateStock(
        connection,
        id,
        item.order_item_id,
        item.medicine_id,
        stripsToAllocate,
        performUser
      );
    }

    // Fetch and process applied B2B offers
    const [appliedOffers] = await connection.query(
      'SELECT * FROM order_offers WHERE order_id = ?',
      [id]
    );

    for (const offer of appliedOffers) {
      const [insertResult] = await connection.query(
        `INSERT INTO order_items (order_id, medicine_id, quantity, unit_price, gst_percentage, subtotal, buy_by, purchase_cost, gross_profit, profit_percentage, is_complimentary, offer_reason)
         VALUES (?, ?, ?, 0.00, 0.00, 0.00, 'PACK', ?, ?, -100.00, 1, ?)`,
        [id, offer.medicine_id, offer.quantity, offer.estimated_cost, -offer.estimated_cost, offer.reason]
      );
      const complimentaryItemId = insertResult.insertId;

      const [meds] = await connection.query("SELECT pack_size FROM medicines WHERE medicine_id = ?", [offer.medicine_id]);
      const packSize = meds.length > 0 ? (meds[0].pack_size || 20) : 20;
      const stripsToAllocate = offer.quantity * packSize;

      await fefoService.allocateStock(
        connection,
        id,
        complimentaryItemId,
        offer.medicine_id,
        stripsToAllocate,
        performUser
      );

      // Update order_offers batch allocations mapping
      const [allocRows] = await connection.query(
        `SELECT ba.batch_id, b.batch_number 
         FROM batch_allocations ba
         JOIN batches b ON ba.batch_id = b.batch_id
         WHERE ba.order_item_id = ?`,
        [complimentaryItemId]
      );
      if (allocRows.length > 0) {
        await connection.query(
          "UPDATE order_offers SET batch_id = ?, batch_number = ? WHERE order_offer_id = ?",
          [allocRows[0].batch_id, allocRows[0].batch_number, offer.order_offer_id]
        );
      }
    }

    // Validate and calculate discount/total on the backend
    let discountPct = parseFloat(discountPercentage || 0);
    if (isNaN(discountPct) || discountPct < 0 || discountPct > 100) {
      await connection.rollback();
      return res.status(400).json({ message: 'Discount percentage must be a valid number between 0% and 100%.' });
    }

    const calculated = orderCalculationService.calculateOrder(items, discountPct);
    const approvedBy = req.user.staff_name || req.user.email || 'ADMIN';
    const approvedRole = req.user.role;

    // Recalculate order's aggregated profit parameters including complimentary costs
    const [allOrderItems] = await connection.query(
      "SELECT purchase_cost, subtotal FROM order_items WHERE order_id = ?",
      [id]
    );
    let totalOrderPurchaseCost = 0;
    let totalOrderSubtotal = 0;
    for (const oi of allOrderItems) {
      totalOrderPurchaseCost += parseFloat(oi.purchase_cost || 0);
      totalOrderSubtotal += parseFloat(oi.subtotal || 0);
    }
    const orderGrossProfit = totalOrderSubtotal - totalOrderPurchaseCost;
    const orderProfitPercentage = totalOrderSubtotal > 0 ? (orderGrossProfit / totalOrderSubtotal) * 100 : 0.00;

    // Update order status to ACCEPTED, write discount, approval fields, and profits
    await connection.query(
      `UPDATE orders 
       SET status = "ACCEPTED",
           discount_percentage = ?,
           discount_amount = ?,
           total_amount = ?,
           discount_type = ?,
           discount_applied_by = ?,
           approved_by = ?,
           approved_role = ?,
           approved_at = CURRENT_TIMESTAMP,
           purchase_cost = ?,
           gross_profit = ?,
           profit_percentage = ?
       WHERE order_id = ?`,
      [
        calculated.discount_percentage,
        calculated.discount_amount,
        calculated.total_amount,
        discountPct > 0 ? 'ADMIN_MANUAL' : 'NONE',
        req.user.user_id,
        approvedBy,
        approvedRole,
        totalOrderPurchaseCost,
        orderGrossProfit,
        orderProfitPercentage,
        id
      ]
    );

    // Write timeline record
    await connection.query(
      `INSERT INTO order_status_history (order_id, status, notes, changed_by) 
       VALUES (?, 'ACCEPTED', 'Order accepted and stock allocated via FEFO.', ?)`,
      [id, performUser]
    );

   // Auto-generate invoice and ledger debit entry ONLY if one does not already exist
const invNumber = `INV-${String(id).padStart(6, '0')}`;

// Check whether this order already has an invoice
const [existingInvoices] = await connection.query(
  `SELECT invoice_id, invoice_number
   FROM invoices
   WHERE order_id = ?
   LIMIT 1`,
  [id]
);

if (existingInvoices.length === 0) {
  // Get customer's credit period
  const [custInfo] = await connection.query(
    'SELECT credit_period FROM customers WHERE customer_id = ?',
    [order.customer_id]
  );

  const customerDefaultCreditPeriod =
  custInfo.length > 0
    ? parseInt(custInfo[0].credit_period ?? 30, 10)
    : 30;

// Use manually selected period for THIS invoice.
// Otherwise use customer's normal default.
const invoiceCreditPeriod =
  selectedCreditPeriod !== null
    ? selectedCreditPeriod
    : customerDefaultCreditPeriod;

const dueDate = new Date(
  Date.now() + invoiceCreditPeriod * 24 * 60 * 60 * 1000
);

  // Create invoice when order is ACCEPTED
  await connection.query(
    `INSERT INTO invoices
      (
        invoice_number,
        order_id,
        customer_id,
        due_date,
        total_amount,
        paid_amount,
        balance_amount,
        status,
        credit_period,
        outstanding_amount
      )
     VALUES (?, ?, ?, ?, ?, 0.00, ?, 'Pending', ?, ?)`,
    [
      invNumber,
      id,
      order.customer_id,
      dueDate,
      calculated.total_amount,
      calculated.total_amount,
      invoiceCreditPeriod,
      calculated.total_amount
    ]
  );

  // Get latest customer ledger balance
  const [ledgerRows] = await connection.query(
    `SELECT balance
     FROM customer_ledger
     WHERE customer_id = ?
     ORDER BY date DESC, ledger_id DESC
     LIMIT 1`,
    [order.customer_id]
  );

  let runningBalance =
    ledgerRows.length > 0
      ? parseFloat(ledgerRows[0].balance)
      : 0.00;

  runningBalance += parseFloat(calculated.total_amount);

  // Add invoice debit to ledger only once
  await connection.query(
    `INSERT INTO customer_ledger
      (customer_id, description, debit, credit, balance)
     VALUES (?, ?, ?, 0.00, ?)`,
    [
      order.customer_id,
      `Invoice ${invNumber} for Order #${id}`,
      calculated.total_amount,
      runningBalance
    ]
  );

  // Send invoice notification only when invoice is first created
  const [custRowsForNotif] = await connection.query(
    'SELECT user_id FROM customers WHERE customer_id = ?',
    [order.customer_id]
  );

  if (custRowsForNotif.length > 0) {
    await notificationService.createNotification(
      custRowsForNotif[0].user_id,
      'Invoice Generated',
      `Invoice ${invNumber} has been generated for your wholesale Order #${id} for ₹${calculated.total_amount.toFixed(2)}. Due date: ${dueDate.toLocaleDateString()}.`,
      'INFO'
    );
  }

} else {
  console.log(
    `[Invoice] Invoice ${existingInvoices[0].invoice_number} already exists for Order #${id}. Skipping duplicate creation.`
  );
}

    // Notify customer
    const [custRows] = await connection.query('SELECT user_id FROM customers WHERE customer_id = ?', [order.customer_id]);
    if (custRows.length > 0) {
      let notifMessage = "Your order has been approved.";
      if (discountPct > 0) {
        notifMessage = `Congratulations! Your order has been approved with a ${discountPct}% discount.`;
      }

      await notificationService.createNotification(
        custRows[0].user_id,
        'Order Approved',
        notifMessage,
        'SUCCESS'
      );
    }

    await activityLogService.log(
      req,
      'Orders',
      'Approve Order',
      id,
      'Order approved and stock allocated using FEFO'
    );

    if (discountPct > 0) {
      await activityLogService.log(
        req,
        'Discount',
        'Apply Discount',
        id,
        `Applied ${discountPct}% B2B discount to Order #${id} on approval`
      );
    }

    await connection.commit();
    res.json({ message: 'Order approved successfully. Stock allocated using FEFO.' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const updateOrderStatus = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { status, notes } = req.body;

    const performUser = req.user.email || 'STAFF';

    // Fetch order details
    const [orders] = await connection.query(
      'SELECT status, customer_id FROM orders WHERE order_id = ? FOR UPDATE',
      [id]
    );

    if (orders.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found.' });
    }

    const currentStatus = orders[0].status;

    // Validate status workflow
    const validFlow = {
      'NEW': ['ACCEPTED', 'REJECTED', 'CANCELLED'],
      'ACCEPTED': ['PROCESSING', 'CANCELLED'],
      'PROCESSING': ['PACKED', 'CANCELLED'],
      'PACKED': ['DISPATCHED'],
      'DISPATCHED': ['DELIVERED'],
      'DELIVERED': [],
      'REJECTED': [],
      'CANCELLED': []
    };

    if (!validFlow[currentStatus].includes(status)) {
      await connection.rollback();
      return res.status(400).json({ 
        message: `Invalid state transition from ${currentStatus} to ${status}.` 
      });
    }

    // Update status
    await connection.query(
      'UPDATE orders SET status = ? WHERE order_id = ?',
      [status, id]
    );

    // If order is cancelled, cancel corresponding invoice and record credit in customer ledger
    if (status === 'CANCELLED') {
      const [invRows] = await connection.query("SELECT invoice_id, total_amount, customer_id FROM invoices WHERE order_id = ?", [id]);
      if (invRows.length > 0) {
        const invoice = invRows[0];
        await connection.query("UPDATE invoices SET status = 'Cancelled', balance_amount = 0.00 WHERE invoice_id = ?", [invoice.invoice_id]);
        
        const [ledgerRows] = await connection.query(
          "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
          [invoice.customer_id]
        );
        let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
        runningBalance -= parseFloat(invoice.total_amount);

        await connection.query(
          `INSERT INTO customer_ledger (customer_id, description, debit, credit, balance)
           VALUES (?, ?, 0.00, ?, ?)`,
          [invoice.customer_id, `Cancellation credit for Invoice INV-${String(id).padStart(6, '0')}`, invoice.total_amount, runningBalance]
        );
      }
    }

    // Log timeline history
    await connection.query(
      `INSERT INTO order_status_history (order_id, status, notes, changed_by) 
       VALUES (?, ?, ?, ?)`,
      [id, status, notes || `Order updated to ${status}.`, performUser]
    );

    // If order reaches PACKED, automatically prepare delivery entry in delivery management
    if (status === 'PACKED') {
      const [custRows] = await connection.query(
        'SELECT business_name, address, city FROM customers WHERE customer_id = ?',
        [orders[0].customer_id]
      );
      if (custRows.length > 0) {
        const cust = custRows[0];
        // Insert into deliveries
        await connection.query(
          `INSERT INTO deliveries (order_id, delivery_address, city, delivery_status) 
           VALUES (?, ?, ?, 'PENDING')`,
          [id, cust.address, cust.city]
        );
      }
    }

    // Update dispatch/delivery dates in deliveries table
    if (status === 'DISPATCHED') {
      await connection.query(
        'UPDATE deliveries SET delivery_status = "DISPATCHED", dispatch_date = CURRENT_TIMESTAMP WHERE order_id = ?',
        [id]
      );
    }

    if (status === 'DELIVERED') {
      await connection.query(
        'UPDATE deliveries SET delivery_status = "DELIVERED", delivery_date = CURRENT_TIMESTAMP WHERE order_id = ?',
        [id]
      );
    }

    // Notify customer
    const [custRows] = await connection.query('SELECT user_id FROM customers WHERE customer_id = ?', [orders[0].customer_id]);
    if (custRows.length > 0) {
      await notificationService.createNotification(
        custRows[0].user_id,
        `Order ${status}`,
        `Your wholesale Order #${id} is now ${status.toLowerCase()}. ${notes || ''}`,
        status === 'CANCELLED' || status === 'REJECTED' ? 'ERROR' : 'SUCCESS'
      );
    }

    let logAction = 'Update';
    if (status === 'REJECTED') logAction = 'Reject';
    else if (status === 'DISPATCHED') logAction = 'Dispatch Order';
    else if (status === 'DELIVERED') logAction = 'Deliver Order';

    await activityLogService.log(
      req,
      'Orders',
      logAction,
      id,
      `Order status updated to ${status}. Notes: ${notes || 'None'}`
    );

    await connection.commit();
    res.json({ message: `Order status updated to ${status} successfully.` });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const reorderValidate = async (req, res, next) => {
  try {
    const { orderId } = req.body;
    
    // Fetch items of the target order
    const [items] = await db.query(
      `SELECT oi.medicine_id, oi.quantity, m.medicine_name, m.wholesale_price, 
              m.minimum_order_quantity, m.total_stock, m.status, m.pack_type
       FROM order_items oi
       JOIN medicines m ON oi.medicine_id = m.medicine_id
       WHERE oi.order_id = ?`,
      [orderId]
    );

    const result = {
      warnings: [],
      validItems: [],
      priceChanged: false
    };

    for (let item of items) {
      // 1. Check availability
      if (item.status === 'INACTIVE' || item.status === 'OUT OF STOCK' || item.total_stock === 0) {
        result.warnings.push(`Medicine '${item.medicine_name}' is currently unavailable and was excluded.`);
        continue;
      }

      const validatedQty = Math.max(item.quantity, 1);

      result.validItems.push({
        medicine_id: item.medicine_id,
        medicine_name: item.medicine_name,
        wholesale_price: item.wholesale_price,
        pack_type: item.pack_type,
        quantity: validatedQty
      });
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const applyDiscount = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { discountPercentage, discountType } = req.body;

    const discountPct = parseFloat(discountPercentage) || 0;
    if (discountPct < 0 || discountPct > 100) {
      await connection.rollback();
      return res.status(400).json({ message: 'Discount percentage must be between 0 and 100.' });
    }

    if (!['NONE', 'CUSTOMER_DEFAULT', 'ADMIN_MANUAL'].includes(discountType)) {
      await connection.rollback();
      return res.status(400).json({ message: 'Invalid discount type.' });
    }

    // 1. Fetch order details to check status
    const [orderRows] = await connection.query(
      'SELECT status, customer_id FROM orders WHERE order_id = ? FOR UPDATE',
      [id]
    );

    if (orderRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Order not found.' });
    }

    const order = orderRows[0];
    if (order.status !== 'NEW') {
      await connection.rollback();
      return res.status(400).json({ message: 'Discounts can only be modified before the order is accepted.' });
    }

    // 2. Fetch order items with medicine details for recalculation
    const [items] = await connection.query(
      `SELECT oi.quantity, oi.unit_price as wholesale_price, m.gst_percentage 
       FROM order_items oi
       JOIN medicines m ON oi.medicine_id = m.medicine_id
       WHERE oi.order_id = ?`,
      [id]
    );

    if (items.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Order does not have any items.' });
    }

    // 3. Recalculate totals
    const calculated = orderCalculationService.calculateOrder(items, discountPct);

    // 4. Update order record
    const discountAppliedBy = req.user.user_id;
    await connection.query(
      `UPDATE orders 
       SET subtotal = ?, gst_amount = ?, total_amount = ?, discount_percentage = ?, discount_amount = ?, discount_type = ?, discount_applied_by = ?
       WHERE order_id = ?`,
      [calculated.subtotal, calculated.gst_amount, calculated.total_amount, calculated.discount_percentage, calculated.discount_amount, discountType, discountAppliedBy, id]
    );

    // 5. Insert timeline entry
    const changedBy = req.user.email || 'Admin';
    await connection.query(
      `INSERT INTO order_status_history (order_id, status, notes, changed_by) 
       VALUES (?, 'NEW', ?, ?)`,
      [id, `Discount updated to ${calculated.discount_percentage}% (${discountType})`, changedBy]
    );

    await activityLogService.log(
      req,
      'Discount',
      'Apply Discount',
      id,
      `Applied manual ${calculated.discount_percentage}% discount to Order #${id}`
    );

    await connection.commit();

    res.json({
      message: 'Discount applied and order recalculated successfully.',
      totals: {
        subtotal: calculated.subtotal,
        discount_percentage: calculated.discount_percentage,
        discount_amount: calculated.discount_amount,
        gst_amount: calculated.gst_amount,
        total_amount: calculated.total_amount
      }
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const getCustomerOrders = async (req, res, next) => {
  try {
    const { customerId } = req.params;
    const [rows] = await db.query(
      "SELECT order_id, order_date, total_amount, status FROM orders WHERE customer_id = ? ORDER BY order_date DESC",
      [customerId]
    );
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

