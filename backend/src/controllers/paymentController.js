import db from '../config/database.js';
import notificationService from '../services/notificationService.js';
import activityLogService from '../services/activityLogService.js';

// Helper to auto-update overdue invoices
const updateOverdueInvoices = async (connection) => {
  const conn = connection || db;
  await conn.query(
    `UPDATE invoices 
     SET status = 'Overdue' 
     WHERE status IN ('Pending', 'Partially Paid', 'Rejected') 
       AND due_date < CURRENT_TIMESTAMP`
  );
};

export const getInvoices = async (req, res, next) => {
  try {
    await updateOverdueInvoices();

    let query = `
      SELECT 
        i.*,
        i.status AS payment_status,
        i.invoice_date,
        i.created_at AS invoice_created_at,
        o.order_date, 
        c.business_name, 
        c.contact_person AS customer_name,
        c.contact_person,
        p.transaction_reference AS utr,
        p.payment_method,
        p.attachment_path AS receipt,
        p.status AS verification_status
      FROM invoices i
      LEFT JOIN orders o ON i.order_id = o.order_id
      JOIN customers c ON i.customer_id = c.customer_id
      LEFT JOIN (
        SELECT p1.*
        FROM payments p1
        INNER JOIN (
          SELECT invoice_id, MAX(payment_id) as max_pay_id
          FROM payments
          GROUP BY invoice_id
        ) p2 ON p1.payment_id = p2.max_pay_id
      ) p ON i.invoice_id = p.invoice_id
    `;
    const params = [];
    const conditions = [];

    // Filter by ownership if customer
    if (req.user.role === 'USER') {
      conditions.push('i.customer_id = ?');
      params.push(req.user.customer_id);
    } else if (req.query.customerId) {
      conditions.push('i.customer_id = ?');
      params.push(req.query.customerId);
    }

    // Status filter
    if (req.query.status) {
      if (req.query.status === 'Outstanding') {
        conditions.push("i.status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')");
      } else {
        conditions.push('i.status = ?');
        params.push(req.query.status);
      }
    }

    // Search filter
    if (req.query.search) {
      conditions.push("(i.invoice_number LIKE ? OR i.order_id LIKE ? OR c.business_name LIKE ?)");
      const term = `%${req.query.search}%`;
      params.push(term, term, term);
    }

    // Date range filter
    if (req.query.startDate && req.query.endDate) {
      conditions.push("i.invoice_date BETWEEN ? AND ?");
      params.push(req.query.startDate, req.query.endDate);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY i.invoice_date DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    await updateOverdueInvoices();
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT i.*, o.order_date, c.business_name, c.contact_person, c.phone, c.email, c.address, c.city, c.state, c.pin_code, c.credit_limit
       FROM invoices i
       JOIN orders o ON i.order_id = o.order_id
       JOIN customers c ON i.customer_id = c.customer_id
       WHERE i.invoice_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Invoice not found.' });
    }

    const invoice = rows[0];

    // Ownership check for customers
    if (req.user.role === 'USER' && invoice.customer_id !== req.user.customer_id) {
      return res.status(403).json({ message: 'Forbidden: Access denied.' });
    }

    // Fetch payments history
    const [payments] = await db.query(
      'SELECT * FROM payments WHERE invoice_id = ? ORDER BY payment_date DESC',
      [id]
    );

    res.json({ invoice, payments });
  } catch (error) {
    next(error);
  }
};

export const requestExtension = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customerId = req.user.customer_id;

    const [rows] = await db.query('SELECT * FROM invoices WHERE invoice_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Invoice not found.' });
    }

    const invoice = rows[0];
    if (invoice.customer_id !== customerId) {
      return res.status(403).json({ message: 'Forbidden: Access denied.' });
    }

    await db.query('UPDATE invoices SET payment_extension_requested = TRUE WHERE invoice_id = ?', [id]);

    // Notify admins
    const [custRows] = await db.query('SELECT business_name FROM customers WHERE customer_id = ?', [customerId]);
    const customerName = custRows.length > 0 ? custRows[0].business_name : 'Customer';

    await notificationService.createNotification(
      null,
      'Extension Requested',
      `${customerName} has requested a due date extension for Invoice ${invoice.invoice_number}.`,
      'WARNING'
    );

    await activityLogService.log(
      req,
      'Customer',
      'Update',
      id,
      `Requested payment due date extension for Invoice ${invoice.invoice_number}`
    );

    res.json({ message: 'Extension request submitted successfully.' });
  } catch (error) {
    next(error);
  }
};

// Core payment processing logic shared between admin and user
const processPaymentInternal = async (connection, invoiceId, amount, paymentMethod, transactionReference, notes, req, userType) => {
  // Fetch invoice details
  const [invRows] = await connection.query('SELECT * FROM invoices WHERE invoice_id = ? FOR UPDATE', [invoiceId]);
  if (invRows.length === 0) {
    throw new Error('Invoice not found.');
  }

  const invoice = invRows[0];
  const customerId = invoice.customer_id;
  const payAmt = parseFloat(amount);

  if (isNaN(payAmt) || payAmt <= 0) {
    throw new Error('Amount must be a positive number.');
  }

  const newPaidAmount = parseFloat(invoice.paid_amount) + payAmt;
  let newBalanceAmount = parseFloat(invoice.total_amount) - newPaidAmount;
  
  let newStatus = 'Paid';
  if (newPaidAmount === 0) {
    newStatus = 'Pending';
  } else if (newPaidAmount < parseFloat(invoice.total_amount)) {
    newStatus = 'Partially Paid';
  } else if (newPaidAmount > parseFloat(invoice.total_amount)) {
    newStatus = 'Advance Paid';
  }

  // Allow overpayment (advance credit)
  if (newBalanceAmount < 0) {
    newBalanceAmount = 0.00;
  }

  // Update invoice
  await connection.query(
    `UPDATE invoices 
     SET paid_amount = ?, balance_amount = ?, status = ?, outstanding_amount = ? 
     WHERE invoice_id = ?`,
    [newPaidAmount, newBalanceAmount, newStatus, newBalanceAmount, invoiceId]
  );

  // Record payment history
  const [payResult] = await connection.query(
    `INSERT INTO payments (invoice_id, customer_id, amount, payment_method, transaction_reference, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [invoiceId, customerId, payAmt, paymentMethod, transactionReference || null, notes || null]
  );

  // Fetch running balance from ledger
  const [ledgerRows] = await connection.query(
    "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
    [customerId]
  );
  let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
  runningBalance -= payAmt;

  // Insert ledger entry
  await connection.query(
    `INSERT INTO customer_ledger (customer_id, description, debit, credit, balance)
     VALUES (?, ?, 0.00, ?, ?)`,
    [customerId, `Payment received for Invoice ${invoice.invoice_number}`, payAmt, runningBalance]
  );

  // Get customer user ID for notification
  const [custRows] = await connection.query('SELECT user_id, business_name FROM customers WHERE customer_id = ?', [customerId]);
  if (custRows.length > 0) {
    const cust = custRows[0];
    
    // Notification for customer
    await notificationService.createNotification(
      cust.user_id,
      'Payment Received',
      `Payment of ₹${payAmt.toFixed(2)} received for Invoice ${invoice.invoice_number}. Status: ${newStatus}.`,
      'SUCCESS'
    );

    // Notification for admin if customer paid
    if (userType === 'USER') {
      await notificationService.createNotification(
        null,
        'Payment Collected',
        `${cust.business_name} paid ₹${payAmt.toFixed(2)} for Invoice ${invoice.invoice_number} via ${paymentMethod}.`,
        'SUCCESS'
      );
    }
  }

  // Log activity
  await activityLogService.log(
    req,
    'Customer',
    'Update',
    invoiceId,
    `Recorded payment of ₹${payAmt.toFixed(2)} for Invoice ${invoice.invoice_number} via ${paymentMethod}`
  );

  return { paymentId: payResult.insertId, newStatus, newBalanceAmount };
};

export const recordPayment = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { invoiceId, amount, paymentMethod, transactionReference, notes } = req.body;
    
    const result = await processPaymentInternal(
      connection,
      invoiceId,
      amount,
      paymentMethod,
      transactionReference,
      notes,
      req,
      'ADMIN'
    );

    await connection.commit();
    res.json({
      message: 'Payment recorded successfully.',
      ...result
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const payInvoice = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { invoiceId, amount, paymentMethod, transactionReference } = req.body;
    const customerId = req.user.customer_id;

    // Validate ownership
    const [inv] = await connection.query('SELECT customer_id FROM invoices WHERE invoice_id = ?', [invoiceId]);
    if (inv.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Invoice not found.' });
    }
    if (inv[0].customer_id !== customerId) {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Access denied.' });
    }

    const result = await processPaymentInternal(
      connection,
      invoiceId,
      amount,
      paymentMethod,
      transactionReference,
      'Online B2B Portal Payment',
      req,
      'USER'
    );

    await connection.commit();
    res.json({
      message: 'Mock Payment processed successfully.',
      ...result
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const updateInvoiceStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Paid', 'Partially Paid', 'Unpaid', 'Overdue', 'Cancelled'

    const [invRows] = await db.query('SELECT * FROM invoices WHERE invoice_id = ?', [id]);
    if (invRows.length === 0) {
      return res.status(404).json({ message: 'Invoice not found.' });
    }

    const invoice = invRows[0];
    
    await db.query(
      'UPDATE invoices SET status = ? WHERE invoice_id = ?',
      [status, id]
    );

    // If marked cancelled, adjust ledger balance
    if (status === 'Cancelled' && invoice.status !== 'Cancelled') {
      const [ledgerRows] = await db.query(
        "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
        [invoice.customer_id]
      );
      let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
      runningBalance -= parseFloat(invoice.balance_amount);

      await db.query(
        `INSERT INTO customer_ledger (customer_id, description, debit, credit, balance)
         VALUES (?, ?, 0.00, ?, ?)`,
        [invoice.customer_id, `Cancellation offset for Invoice ${invoice.invoice_number}`, invoice.balance_amount, runningBalance]
      );

      await db.query('UPDATE invoices SET balance_amount = 0.00, outstanding_amount = 0.00 WHERE invoice_id = ?', [id]);
    }

    await activityLogService.log(
      req,
      'Customer',
      'Update',
      id,
      `Manually updated Invoice ${invoice.invoice_number} status to ${status}`
    );

    res.json({ message: 'Invoice status updated successfully.' });
  } catch (error) {
    next(error);
  }
};

export const getCustomerLedger = async (req, res, next) => {
  try {
    let customerId = req.user.customer_id;

    if (req.user.role !== 'USER') {
      // Admin looking at ledger
      customerId = req.params.customerId || req.query.customerId;
    }

    if (!customerId) {
      return res.status(400).json({ message: 'Customer ID is required.' });
    }

    // Fetch ledger entries
    const [ledger] = await db.query(
      'SELECT * FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC',
      [customerId]
    );

    // Fetch credit limit & outstanding balance
    const [cust] = await db.query(
      `SELECT c.credit_limit, c.business_name,
              COALESCE(SUM(i.balance_amount), 0) as outstanding_balance
       FROM customers c
       LEFT JOIN invoices i ON c.customer_id = i.customer_id AND i.status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')
       WHERE c.customer_id = ?
       GROUP BY c.customer_id`,
      [customerId]
    );

    res.json({
      customer: cust[0] || null,
      ledger
    });
  } catch (error) {
    next(error);
  }
};

export const getPaymentReports = async (req, res, next) => {
  try {
    await updateOverdueInvoices();

    // 1. Collections stats
    const [collectionsSum] = await db.query('SELECT COALESCE(SUM(amount), 0) as total FROM payments');
    const [outstandingSum] = await db.query("SELECT COALESCE(SUM(balance_amount), 0) as total FROM invoices WHERE status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')");
    const [partiallyPaidCount] = await db.query("SELECT COUNT(*) as count FROM invoices WHERE status = 'Partially Paid'");
    const [overdueSum] = await db.query("SELECT COALESCE(SUM(balance_amount), 0) as total, COUNT(*) as count FROM invoices WHERE status = 'Overdue'");
    const [todayCollections] = await db.query("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE DATE(payment_date) = CURDATE()");

    const summary = {
      totalCollections: parseFloat(collectionsSum[0].total),
      outstandingAmount: parseFloat(outstandingSum[0].total),
      partiallyPaidCount: partiallyPaidCount[0].count,
      overdueAmount: parseFloat(overdueSum[0].total),
      overdueCount: overdueSum[0].count,
      todayCollection: parseFloat(todayCollections[0].total)
    };

    // 2. Daily Collection Report
    const [dailyReport] = await db.query(`
      SELECT DATE(payment_date) as date, SUM(amount) as amount, COUNT(*) as count
      FROM payments
      GROUP BY DATE(payment_date)
      ORDER BY date DESC
      LIMIT 30
    `);

    // 3. Monthly Collection Report
    const [monthlyReport] = await db.query(`
      SELECT DATE_FORMAT(payment_date, '%Y-%m') as month, SUM(amount) as amount, COUNT(*) as count
      FROM payments
      GROUP BY month
      ORDER BY month DESC
      LIMIT 12
    `);

    // 4. Outstanding Customers
    const [outstandingCustomers] = await db.query(`
      SELECT c.customer_id, c.business_name, c.contact_person, c.phone, c.credit_limit,
             COALESCE(SUM(i.balance_amount), 0) as outstanding_balance,
             MAX(p.payment_date) as last_payment_date
      FROM customers c
      JOIN invoices i ON c.customer_id = i.customer_id AND i.status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')
      LEFT JOIN payments p ON c.customer_id = p.customer_id
      GROUP BY c.customer_id
      ORDER BY outstanding_balance DESC
    `);

    // 5. Overdue Customers
    const [overdueCustomers] = await db.query(`
      SELECT c.customer_id, c.business_name, c.contact_person, c.phone,
             COALESCE(SUM(i.balance_amount), 0) as overdue_balance,
             COUNT(i.invoice_id) as overdue_invoices_count
      FROM customers c
      JOIN invoices i ON c.customer_id = i.customer_id AND i.status = 'Overdue'
      GROUP BY c.customer_id
      ORDER BY overdue_balance DESC
    `);

    // 6. Payment Aging Report (0-30 days, 31-60 days, 61-90 days, 91+ days)
    const [agingReport] = await db.query(`
      SELECT 
        SUM(CASE WHEN DATEDIFF(CURRENT_TIMESTAMP, due_date) <= 0 THEN balance_amount ELSE 0 END) as current_due,
        SUM(CASE WHEN DATEDIFF(CURRENT_TIMESTAMP, due_date) BETWEEN 1 AND 30 THEN balance_amount ELSE 0 END) as aging_1_30,
        SUM(CASE WHEN DATEDIFF(CURRENT_TIMESTAMP, due_date) BETWEEN 31 AND 60 THEN balance_amount ELSE 0 END) as aging_31_60,
        SUM(CASE WHEN DATEDIFF(CURRENT_TIMESTAMP, due_date) BETWEEN 61 AND 90 THEN balance_amount ELSE 0 END) as aging_61_90,
        SUM(CASE WHEN DATEDIFF(CURRENT_TIMESTAMP, due_date) > 90 THEN balance_amount ELSE 0 END) as aging_90_plus
      FROM invoices
      WHERE status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')
    `);

    res.json({
      summary,
      dailyReport,
      monthlyReport,
      outstandingCustomers,
      overdueCustomers,
      agingReport: agingReport[0] || { current_due: 0, aging_1_30: 0, aging_31_60: 0, aging_61_90: 0, aging_90_plus: 0 }
    });
  } catch (error) {
    next(error);
  }
};

export const submitPortalPayment = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { invoiceId, amount, paymentMethod, transactionReference, notes } = req.body;
    const customerId = req.user.customer_id;
    const attachmentPath = req.file ? `/uploads/payments/${req.file.filename}` : null;

    // Validate ownership of invoice
    const [invRows] = await connection.query('SELECT * FROM invoices WHERE invoice_id = ?', [invoiceId]);
    if (invRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Invoice not found.' });
    }
    const invoice = invRows[0];
    if (invoice.customer_id !== customerId) {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Access denied.' });
    }

    // Insert payment record as Verification Pending
    await connection.query(
      `INSERT INTO payments (invoice_id, customer_id, amount, payment_method, transaction_reference, notes, status, attachment_path)
       VALUES (?, ?, ?, ?, ?, ?, 'Verification Pending', ?)`,
      [invoiceId, customerId, amount, paymentMethod, transactionReference, notes, attachmentPath]
    );

    // Update invoice status to 'Verification Pending'
    await connection.query(
      "UPDATE invoices SET status = 'Verification Pending' WHERE invoice_id = ?",
      [invoiceId]
    );

    // Send notifications to Accounts Managers & Admin team
    const [custRows] = await connection.query('SELECT business_name FROM customers WHERE customer_id = ?', [customerId]);
    const businessName = custRows[0]?.business_name || 'B2B Client';

    await notificationService.createNotification(
      null,
      'Payment Verification Pending',
      `Client ${businessName} has uploaded proof for payment of ${amount} targeting Invoice ${invoice.invoice_number}.`,
      'WARNING'
    );

    await connection.commit();
    res.json({ message: 'Payment receipt submitted successfully and is now pending verification.' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const verifyPayment = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { paymentId } = req.params;
    const { action, notes, approvedAmount } = req.body; // 'Approve' or 'Reject'

    // Fetch payment record
    const [payRows] = await connection.query('SELECT * FROM payments WHERE payment_id = ? FOR UPDATE', [paymentId]);
    if (payRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Payment record not found.' });
    }
    const payment = payRows[0];
    if (payment.status !== 'Verification Pending') {
      await connection.rollback();
      return res.status(400).json({ message: 'Payment has already been verified.' });
    }

    // Fetch corresponding invoice
    const [invRows] = await connection.query('SELECT * FROM invoices WHERE invoice_id = ? FOR UPDATE', [payment.invoice_id]);
    if (invRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Invoice not found.' });
    }
    const invoice = invRows[0];

    // Fetch customer details
    const [custRows] = await connection.query('SELECT user_id, business_name FROM customers WHERE customer_id = ?', [payment.customer_id]);
    const customer = custRows[0];

    if (action === 'Approve') {
      const payAmt = approvedAmount ? parseFloat(approvedAmount) : parseFloat(payment.amount);
      
      // Update payment record with verified amount
      await connection.query(
        "UPDATE payments SET amount = ? WHERE payment_id = ?",
        [payAmt, paymentId]
      );

      const newPaidAmount = parseFloat(invoice.paid_amount) + payAmt;
      let newBalanceAmount = parseFloat(invoice.total_amount) - newPaidAmount;
      if (newBalanceAmount < 0) newBalanceAmount = 0.00;

      let newStatus = 'Paid';
      if (newPaidAmount === 0) {
        newStatus = 'Pending';
      } else if (newPaidAmount < parseFloat(invoice.total_amount)) {
        newStatus = 'Partially Paid';
      } else if (newPaidAmount > parseFloat(invoice.total_amount)) {
        newStatus = 'Advance Paid';
      }

      // Update invoice
      await connection.query(
        'UPDATE invoices SET paid_amount = ?, balance_amount = ?, status = ?, outstanding_amount = ? WHERE invoice_id = ?',
        [newPaidAmount, newBalanceAmount, newStatus, newBalanceAmount, payment.invoice_id]
      );

      // Update payment record status and audit
      await connection.query(
        "UPDATE payments SET status = 'Approved', notes = ?, verified_by_name = ? WHERE payment_id = ?",
        [notes || payment.notes, req.user.staff_name || 'Accounts Specialist', paymentId]
      );

      // Fetch running ledger balance
      const [ledgerRows] = await connection.query(
        "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
        [payment.customer_id]
      );
      let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
      runningBalance -= payAmt;

      // Log credit ledger entry
      await connection.query(
        `INSERT INTO customer_ledger (customer_id, description, debit, credit, balance)
         VALUES (?, ?, 0.00, ?, ?)`,
        [payment.customer_id, `Payment received for Invoice ${invoice.invoice_number}`, payAmt, runningBalance]
      );

      // Notify customer
      if (customer) {
        await notificationService.createNotification(
          customer.user_id,
          'Payment Approved',
          `Your payment of ₹${payAmt.toFixed(2)} for Invoice ${invoice.invoice_number} has been approved. Status: ${newStatus}.`,
          'SUCCESS'
        );
      }

      // Log action activity
      await activityLogService.log(
        req,
        'Accounts',
        'Update',
        payment.invoice_id,
        `Approved payment of ₹${payAmt.toFixed(2)} for Invoice ${invoice.invoice_number}`
      );

    } else if (action === 'Reject') {
      const isOverdue = new Date() > new Date(invoice.due_date);
      const resetStatus = isOverdue ? 'Overdue' : 'Pending';

      await connection.query(
        'UPDATE invoices SET status = ? WHERE invoice_id = ?',
        [resetStatus, payment.invoice_id]
      );

      // Update payment status to Rejected
      await connection.query(
        "UPDATE payments SET status = 'Rejected', rejection_reason = ?, verified_by_name = ? WHERE payment_id = ?",
        [notes || 'Payment proof verification failed.', req.user.staff_name || 'Accounts Specialist', paymentId]
      );

      // Notify customer
      const verifiedBy = req.user.staff_name || 'Accounts Specialist';
      const dateStr = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const reason = notes || 'Verification failed.';
      if (customer) {
        await notificationService.createNotification(
          customer.user_id,
          'Payment Rejected',
          `Your payment submission for Invoice ${invoice.invoice_number} was rejected by ${verifiedBy} on ${dateStr}. Reason: ${reason}`,
          'DANGER'
        );
      }

      // Log activity
      await activityLogService.log(
        req,
        'Accounts',
        'Update',
        payment.invoice_id,
        `Rejected payment submission for Invoice ${invoice.invoice_number}`
      );
    }

    await connection.commit();
    res.json({ message: `Payment has been successfully ${action === 'Approve' ? 'approved' : 'rejected'}.` });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const getPendingVerifications = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT p.*, c.business_name, c.contact_person, i.invoice_number, i.order_id, i.invoice_date, i.total_amount, i.balance_amount
      FROM payments p
      JOIN customers c ON p.customer_id = c.customer_id
      JOIN invoices i ON p.invoice_id = i.invoice_id
      WHERE p.status = 'Verification Pending'
      ORDER BY p.created_at ASC
    `);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const createInvoice = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { customerId, orderId, totalAmount, paidAmount, dueDate, status } = req.body;
    
    // Generate unique invoice number
    const [maxIdRow] = await connection.query("SELECT COALESCE(MAX(invoice_id), 0) + 1 as nextId FROM invoices");
    const nextId = maxIdRow[0].nextId;
    const invoiceNumber = `INV-${String(nextId).padStart(6, '0')}`;
    
    const paid = paidAmount ? parseFloat(paidAmount) : 0.00;
    const total = parseFloat(totalAmount);
    const balance = total - paid;
    
    // Fetch customer's credit period
    const [custInfo] = await connection.query(
      'SELECT credit_period FROM customers WHERE customer_id = ?',
      [customerId]
    );
    const creditPeriod = custInfo.length > 0 ? (custInfo[0].credit_period || 30) : 30;
    
    const dateDue = dueDate ? new Date(dueDate) : new Date(Date.now() + creditPeriod * 24 * 60 * 60 * 1000);
    const orderRef = orderId ? parseInt(orderId) : 0;
    const invStatus = status || 'Pending';

    await connection.query(
      `INSERT INTO invoices (invoice_number, order_id, customer_id, due_date, total_amount, paid_amount, balance_amount, status, credit_period, outstanding_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [invoiceNumber, orderRef, customerId, dateDue, total, paid, balance, invStatus, creditPeriod, balance]
    );

    // Get latest ledger balance
    const [ledgerRows] = await connection.query(
      "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
      [customerId]
    );
    let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
    runningBalance += total;

    // Insert debit entry in ledger
    await connection.query(
      `INSERT INTO customer_ledger (customer_id, description, debit, credit, balance)
       VALUES (?, ?, ?, 0.00, ?)`,
      [customerId, `Manual Invoice debit: ${invoiceNumber}`, total, runningBalance]
    );

    await connection.commit();
    res.status(201).json({ message: 'Invoice manually created successfully.', invoiceNumber });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const editInvoice = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params;
    const { totalAmount, paidAmount, dueDate, status } = req.body;

    const [invRows] = await connection.query("SELECT * FROM invoices WHERE invoice_id = ? FOR UPDATE", [id]);
    if (invRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Invoice not found.' });
    }
    const invoice = invRows[0];

    const total = totalAmount ? parseFloat(totalAmount) : parseFloat(invoice.total_amount);
    const paid = paidAmount ? parseFloat(paidAmount) : parseFloat(invoice.paid_amount);
    const balance = total - paid;
    const dateDue = dueDate ? new Date(dueDate) : new Date(invoice.due_date);
    const invStatus = status || invoice.status;

    await connection.query(
      `UPDATE invoices 
       SET total_amount = ?, paid_amount = ?, balance_amount = ?, due_date = ?, status = ?, outstanding_amount = ?
       WHERE invoice_id = ?`,
      [total, paid, balance, dateDue, invStatus, balance, id]
    );

    await connection.commit();
    res.json({ message: 'Invoice updated successfully.' });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const getAdminInvoices = async (req, res, next) => {
  try {
    await updateOverdueInvoices();

    let query = `
      SELECT 
        i.*,
        i.status AS payment_status,
        i.invoice_date,
        i.created_at AS invoice_created_at,
        o.order_date, 
        c.business_name, 
        c.contact_person AS customer_name,
        c.contact_person,
        p.transaction_reference AS utr,
        p.payment_method,
        p.attachment_path AS receipt,
        p.status AS verification_status
      FROM invoices i
      LEFT JOIN orders o ON i.order_id = o.order_id
      JOIN customers c ON i.customer_id = c.customer_id
      LEFT JOIN (
        SELECT p1.*
        FROM payments p1
        INNER JOIN (
          SELECT invoice_id, MAX(payment_id) as max_pay_id
          FROM payments
          GROUP BY invoice_id
        ) p2 ON p1.payment_id = p2.max_pay_id
      ) p ON i.invoice_id = p.invoice_id
    `;
    const params = [];
    const conditions = [];

    // Customer filter if passed in query
    if (req.query.customerId) {
      conditions.push('i.customer_id = ?');
      params.push(req.query.customerId);
    }

    // Status filter
    if (req.query.status) {
      if (req.query.status === 'Outstanding') {
        conditions.push("i.status IN ('Pending', 'Partially Paid', 'Overdue', 'Rejected')");
      } else {
        conditions.push('i.status = ?');
        params.push(req.query.status);
      }
    }

    // Search filter
    if (req.query.search) {
      conditions.push("(i.invoice_number LIKE ? OR i.order_id LIKE ? OR c.business_name LIKE ?)");
      const term = `%${req.query.search}%`;
      params.push(term, term, term);
    }

    // Date range filter
    if (req.query.startDate && req.query.endDate) {
      conditions.push("i.invoice_date BETWEEN ? AND ?");
      params.push(req.query.startDate, req.query.endDate);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY i.invoice_date DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};
