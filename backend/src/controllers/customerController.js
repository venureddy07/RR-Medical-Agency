import db from '../config/database.js';
import notificationService from '../services/notificationService.js';
import activityLogService from '../services/activityLogService.js';

export const getAllCustomers = async (req, res, next) => {
  try {
    const { type, status } = req.query;
    let query = `
      SELECT c.*, u.email as user_email, u.account_status,
             (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.customer_id) as total_orders,
             (SELECT COALESCE(SUM(total_amount), 0) FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'DELIVERED') as total_purchase_value
      FROM customers c
      JOIN users u ON c.user_id = u.user_id
      WHERE 1=1
    `;
    const params = [];

    if (type) {
      query += ' AND c.business_type = ?';
      params.push(type);
    }

    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }

    query += ' ORDER BY c.business_name ASC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT c.*, u.email as user_email, u.account_status 
       FROM customers c
       JOIN users u ON c.user_id = u.user_id
       WHERE c.customer_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Customer not found.' });
    }

    const customer = rows[0];

    // Fetch order statistics
    const [stats] = await db.query(
      `SELECT COUNT(*) as total_orders,
              COALESCE(SUM(CASE WHEN status = 'DELIVERED' THEN total_amount ELSE 0 END), 0) as total_purchase,
              COALESCE(SUM(CASE WHEN status = 'NEW' OR status = 'ACCEPTED' OR status = 'PROCESSING' OR status = 'PACKED' OR status = 'DISPATCHED' THEN 1 ELSE 0 END), 0) as active_orders
       FROM orders 
       WHERE customer_id = ?`,
      [id]
    );

    // Fetch recent 10 orders
    const [recentOrders] = await db.query(
      'SELECT order_id, order_date, total_amount, status FROM orders WHERE customer_id = ? ORDER BY order_date DESC LIMIT 10',
      [id]
    );

    res.json({
      customer,
      stats: stats[0],
      recentOrders
    });
  } catch (error) {
    next(error);
  }
};

export const updateCustomerStatus = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { status } = req.body; // 'VERIFIED' | 'ACTIVE' | 'BLOCKED' | 'PENDING'

    // Fetch customer details
    const [custRows] = await connection.query(
      'SELECT user_id, business_name FROM customers WHERE customer_id = ? FOR UPDATE',
      [id]
    );

    if (custRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Customer not found.' });
    }

    const customer = custRows[0];

    // Update customer status
    await connection.query(
      'UPDATE customers SET status = ? WHERE customer_id = ?',
      [status, id]
    );

    // Update corresponding user status
    await connection.query(
      'UPDATE users SET account_status = ? WHERE user_id = ?',
      [status, customer.user_id]
    );

    // Send notifications based on the action
    let title = 'Account Status Update';
    let message = `Your B2B account status has been updated to ${status}.`;
    let type = 'INFO';

    if (status === 'ACTIVE' || status === 'VERIFIED') {
      title = 'Business Account Approved';
      message = `Your business registration request for '${customer.business_name}' has been approved by the administrator. You can now log in and place orders.`;
      type = 'SUCCESS';
    } else if (status === 'BLOCKED') {
      title = 'Account Blocked';
      message = `Your B2B account has been temporarily blocked. Please contact RR MEDICAL AGENCY admin support.`;
      type = 'ERROR';
    }

    await notificationService.createNotification(customer.user_id, title, message, type);

    const auditAction = (status === 'ACTIVE' || status === 'VERIFIED') ? 'Approve' : 'Deactivate';
    const auditDesc = (status === 'ACTIVE' || status === 'VERIFIED')
      ? `Approved B2B customer account: ${customer.business_name}`
      : `Blocked/Deactivated B2B customer account: ${customer.business_name}`;

    await activityLogService.log(req, 'Customer', auditAction, id, auditDesc);

    await connection.commit();
    res.json({ message: `Customer account status updated to ${status} successfully.` });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const customerId = req.user.customer_id;
    const { contactPerson, phone, email, address, city, state, pinCode } = req.body;

    // Drug license and GST numbers are immutable once registered, and must be edited by an admin
    await db.query(
      `UPDATE customers 
       SET contact_person = ?, phone = ?, email = ?, address = ?, city = ?, state = ?, pin_code = ?
       WHERE customer_id = ?`,
      [contactPerson, phone, email, address, city, state, pinCode, customerId]
    );

    // Update email in USERS table too
    await db.query(
      'UPDATE users SET email = ? WHERE user_id = ?',
      [email, req.user.user_id]
    );

    res.json({ message: 'Business profile updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const updateCustomerDiscount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { customerType, defaultDiscountPercentage, discountEnabled } = req.body;

    // Validate inputs
    const discountPct = parseFloat(defaultDiscountPercentage) || 0;
    if (discountPct < 0 || discountPct > 100) {
      return res.status(400).json({ message: 'Discount percentage must be between 0 and 100.' });
    }

    if (!['REGULAR', 'LOYAL', 'PREMIUM'].includes(customerType)) {
      return res.status(400).json({ message: 'Invalid customer type.' });
    }

    if (!['YES', 'NO'].includes(discountEnabled)) {
      return res.status(400).json({ message: 'Invalid discount enabled status.' });
    }

    await db.query(
      `UPDATE customers 
       SET customer_type = ?, default_discount_percentage = ?, discount_enabled = ?
       WHERE customer_id = ?`,
      [customerType, discountPct, discountEnabled, id]
    );

    res.json({ message: 'Customer discount profile updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params; // customer_id

    // 1. Fetch customer details
    const [customerRows] = await connection.query(
      'SELECT user_id FROM customers WHERE customer_id = ?',
      [id]
    );

    if (customerRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Customer not found.' });
    }

    const customer = customerRows[0];
    const targetUserId = customer.user_id;

    // 2. Fetch all orders for this customer
    const [orderRows] = await connection.query(
      'SELECT order_id FROM orders WHERE customer_id = ?',
      [id]
    );
    const orderIds = orderRows.map(row => row.order_id);

    if (orderIds.length > 0) {
      // 3. Delete dependent records linked to orders
      // Delete from batch_allocations
      await connection.query(
        `DELETE FROM batch_allocations WHERE order_item_id IN (
          SELECT order_item_id FROM order_items WHERE order_id IN (?)
        )`,
        [orderIds]
      );

      // Delete from order_items
      await connection.query(
        'DELETE FROM order_items WHERE order_id IN (?)',
        [orderIds]
      );

      // Delete from order_status_history
      await connection.query(
        'DELETE FROM order_status_history WHERE order_id IN (?)',
        [orderIds]
      );

      // Delete from deliveries
      await connection.query(
        'DELETE FROM deliveries WHERE order_id IN (?)',
        [orderIds]
      );

      // Delete from stock_movements
      await connection.query(
        'DELETE FROM stock_movements WHERE reference_order_id IN (?)',
        [orderIds]
      );

      // Delete from orders
      await connection.query(
        'DELETE FROM orders WHERE customer_id = ?',
        [id]
      );
    }

    // 4. Delete notifications linked to user_id
    await connection.query(
      'DELETE FROM notifications WHERE user_id = ?',
      [targetUserId]
    );

    // 5. Delete customer profile
    await connection.query(
      'DELETE FROM customers WHERE customer_id = ?',
      [id]
    );

    // 6. Delete linked user account
    await connection.query(
      'DELETE FROM users WHERE user_id = ?',
      [targetUserId]
    );

    await connection.commit();
    res.json({ message: 'Customer permanently deleted successfully.' });
  } catch (error) {
    await connection.rollback();
    res.status(400).json({ message: `Failed to delete customer: ${error.message}` });
  } finally {
    connection.release();
  }
};

export const getActiveApprovedCustomers = async (req, res, next) => {
  try {
    const query = `
      SELECT 
        c.customer_id,
        u.business_id AS customer_code,
        c.business_name,
        c.contact_person AS owner_name,
        c.email,
        c.phone,
        c.credit_limit,
        c.status AS account_status,
        COALESCE(
          (SELECT SUM(i.balance_amount) 
           FROM invoices i 
           WHERE i.customer_id = c.customer_id 
             AND i.status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')
          ), 0
        ) AS outstanding_balance,
        (c.credit_limit - COALESCE(
          (SELECT SUM(i.balance_amount) 
           FROM invoices i 
           WHERE i.customer_id = c.customer_id 
             AND i.status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')
          ), 0
        )) AS available_credit
      FROM customers c
      JOIN users u ON c.user_id = u.user_id
      WHERE c.status = 'ACTIVE' AND u.account_status = 'ACTIVE'
      ORDER BY c.business_name ASC
    `;
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};
