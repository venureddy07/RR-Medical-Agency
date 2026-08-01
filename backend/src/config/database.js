import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'rr_medical_agency',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test connection
try {
  const connection = await pool.getConnection();
  console.log('Database connected successfully to:', process.env.DB_NAME || 'rr_medical_agency');
  
  // Create contact_messages table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      message_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      business_name VARCHAR(150) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      email VARCHAR(150) NOT NULL,
      message TEXT NOT NULL,
      category VARCHAR(50) NOT NULL,
      priority ENUM('HIGH', 'NORMAL', 'LOW') DEFAULT 'NORMAL',
      status ENUM('NEW', 'READ', 'REPLIED') DEFAULT 'NEW',
      assigned_department VARCHAR(100) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // Dynamic migrations check for pre-existing tables
  const [cols] = await connection.query("SHOW COLUMNS FROM contact_messages");
  const colNames = cols.map(c => c.Field);
  
  if (!colNames.includes('category')) {
    await connection.query("ALTER TABLE contact_messages ADD COLUMN category VARCHAR(50) NOT NULL DEFAULT 'General Inquiry'");
  }
  if (!colNames.includes('priority')) {
    await connection.query("ALTER TABLE contact_messages ADD COLUMN priority ENUM('HIGH', 'NORMAL', 'LOW') DEFAULT 'NORMAL'");
  }
  if (!colNames.includes('assigned_department')) {
    await connection.query("ALTER TABLE contact_messages ADD COLUMN assigned_department VARCHAR(100) DEFAULT NULL");
  }
  
  console.log('contact_messages table checked/created successfully.');
  
  // Migrate staff table for Delegated Admin Authority
  const [staffCols] = await connection.query("SHOW COLUMNS FROM staff");
  const staffColNames = staffCols.map(c => c.Field);
  
  if (!staffColNames.includes('admin_authority')) {
    await connection.query("ALTER TABLE staff ADD COLUMN admin_authority TINYINT(1) NOT NULL DEFAULT 0");
  }
  if (!staffColNames.includes('delegated_by_name')) {
    await connection.query("ALTER TABLE staff ADD COLUMN delegated_by_name VARCHAR(150) DEFAULT NULL");
  }
  if (!staffColNames.includes('delegated_at')) {
    await connection.query("ALTER TABLE staff ADD COLUMN delegated_at TIMESTAMP NULL DEFAULT NULL");
  }
  
  console.log('staff table updated with Delegated Admin columns.');

  // Create invoices table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS invoices (
      invoice_id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_number VARCHAR(50) UNIQUE NOT NULL,
      order_id INT NOT NULL,
      customer_id INT NOT NULL,
      invoice_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      due_date TIMESTAMP NOT NULL,
      total_amount DECIMAL(10, 2) NOT NULL,
      paid_amount DECIMAL(10, 2) DEFAULT 0.00,
      balance_amount DECIMAL(10, 2) NOT NULL,
      status ENUM('Pending', 'Verification Pending', 'Paid', 'Partially Paid', 'Rejected', 'Overdue', 'Cancelled') DEFAULT 'Pending',
      payment_extension_requested TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
      FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE
    )
  `);

  // Create payments table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS payments (
      payment_id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_id INT DEFAULT NULL,
      customer_id INT NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      payment_method VARCHAR(50) NOT NULL,
      transaction_reference VARCHAR(100) DEFAULT NULL,
      notes TEXT DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id) ON DELETE SET NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE
    )
  `);

  // Create customer_ledger table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS customer_ledger (
      ledger_id INT AUTO_INCREMENT PRIMARY KEY,
      customer_id INT NOT NULL,
      date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      description VARCHAR(255) NOT NULL,
      debit DECIMAL(10, 2) DEFAULT 0.00,
      credit DECIMAL(10, 2) DEFAULT 0.00,
      balance DECIMAL(10, 2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE
    )
  `);

  // Add credit_limit column to customers table if not exists
  const [custCols] = await connection.query("SHOW COLUMNS FROM customers");
  const custColNames = custCols.map(c => c.Field);
  if (!custColNames.includes('credit_limit')) {
    await connection.query("ALTER TABLE customers ADD COLUMN credit_limit DECIMAL(10, 2) NOT NULL DEFAULT 200000.00");
  }

  console.log('Payments and ledger tables checked/created.');

  // Add status and attachment columns to payments
  const [payCols] = await connection.query("SHOW COLUMNS FROM payments");
  const payColNames = payCols.map(c => c.Field);
  if (!payColNames.includes('status')) {
    await connection.query("ALTER TABLE payments ADD COLUMN status ENUM('Verification Pending', 'Approved', 'Rejected') DEFAULT 'Approved'");
  }
  if (!payColNames.includes('attachment_path')) {
    await connection.query("ALTER TABLE payments ADD COLUMN attachment_path VARCHAR(255) DEFAULT NULL");
  }
  if (!payColNames.includes('verified_by_name')) {
    await connection.query("ALTER TABLE payments ADD COLUMN verified_by_name VARCHAR(150) DEFAULT NULL");
  }
  if (!payColNames.includes('rejection_reason')) {
    await connection.query("ALTER TABLE payments ADD COLUMN rejection_reason TEXT DEFAULT NULL");
  }

  // Adjust invoices status enum and migrate Unpaid to Pending safely
  await connection.query("ALTER TABLE invoices MODIFY COLUMN status VARCHAR(50)");
  await connection.query("UPDATE invoices SET status = 'Pending' WHERE status = 'Unpaid'");
  await connection.query("ALTER TABLE invoices MODIFY COLUMN status ENUM('Pending', 'Verification Pending', 'Paid', 'Partially Paid', 'Rejected', 'Overdue', 'Cancelled') DEFAULT 'Pending'");

  // Adjust users role enum to support ACCOUNTS_MANAGER
  const [userCols] = await connection.query("SHOW COLUMNS FROM users");
  const roleCol = userCols.find(c => c.Field === 'role');
  if (roleCol && !roleCol.Type.includes('ACCOUNTS_MANAGER')) {
    await connection.query("ALTER TABLE users MODIFY COLUMN role VARCHAR(50)");
    await connection.query("ALTER TABLE users MODIFY COLUMN role ENUM('SUPER_ADMIN','ADMIN','INVENTORY_MANAGER','ORDER_MANAGER','DELIVERY_MANAGER','ACCOUNTS_MANAGER','USER') NOT NULL");
  }

  // Adjust staff staff_role enum to support ACCOUNTS_MANAGER
  const [staffColsList] = await connection.query("SHOW COLUMNS FROM staff");
  const staffRoleCol = staffColsList.find(c => c.Field === 'staff_role');
  if (staffRoleCol && !staffRoleCol.Type.includes('ACCOUNTS_MANAGER')) {
    await connection.query("ALTER TABLE staff MODIFY COLUMN staff_role VARCHAR(50)");
    await connection.query("ALTER TABLE staff MODIFY COLUMN staff_role ENUM('SUPER_ADMIN','ADMIN','INVENTORY_MANAGER','ORDER_MANAGER','DELIVERY_MANAGER','ACCOUNTS_MANAGER') NOT NULL");
  }

  // Check and add delivery_notes and priority columns to deliveries table
  const [delCols] = await connection.query("SHOW COLUMNS FROM deliveries");
  const delColNames = delCols.map(c => c.Field);
  if (!delColNames.includes('delivery_notes')) {
    await connection.query("ALTER TABLE deliveries ADD COLUMN delivery_notes TEXT DEFAULT NULL");
  }
  if (!delColNames.includes('priority')) {
    await connection.query("ALTER TABLE deliveries ADD COLUMN priority ENUM('HIGH', 'NORMAL', 'LOW') DEFAULT 'NORMAL'");
  }

  // Check and add columns to medicines table
  const [medCols] = await connection.query("SHOW COLUMNS FROM medicines");
  const medColNames = medCols.map(c => c.Field);
  if (!medColNames.includes('pack_size')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN pack_size INT NOT NULL DEFAULT 20");
  }
  if (!medColNames.includes('units_per_strip')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN units_per_strip INT NOT NULL DEFAULT 15");
  }
  if (!medColNames.includes('total_units')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN total_units INT NOT NULL DEFAULT 300");
  }
  if (!medColNames.includes('purchase_price_strip')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN purchase_price_strip DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!medColNames.includes('selling_price_strip')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN selling_price_strip DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!medColNames.includes('profit_per_pack')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN profit_per_pack DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!medColNames.includes('profit_per_strip')) {
    await connection.query("ALTER TABLE medicines ADD COLUMN profit_per_strip DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }

  // Backfill medicine strip prices/profits if they are 0.00
  await connection.query(`
    UPDATE medicines 
    SET purchase_price_strip = ROUND(purchase_price / pack_size, 2),
        selling_price_strip = ROUND(wholesale_price / pack_size, 2),
        profit_per_pack = ROUND(wholesale_price - purchase_price, 2),
        profit_per_strip = ROUND((wholesale_price / pack_size) - (purchase_price / pack_size), 2)
    WHERE profit_per_pack = 0.00 OR profit_per_strip = 0.00
  `);

  // Check and add columns to customers table
  if (!custColNames.includes('credit_period')) {
    await connection.query("ALTER TABLE customers ADD COLUMN credit_period INT NOT NULL DEFAULT 30");
  }
  if (!custColNames.includes('payment_rating')) {
    await connection.query("ALTER TABLE customers ADD COLUMN payment_rating VARCHAR(50) NOT NULL DEFAULT 'Good'");
  }

  // Check and add columns to invoices table
  const [invoiceCols] = await connection.query("SHOW COLUMNS FROM invoices");
  const invoiceColNames = invoiceCols.map(c => c.Field);
  if (!invoiceColNames.includes('credit_period')) {
    await connection.query("ALTER TABLE invoices ADD COLUMN credit_period INT NOT NULL DEFAULT 30");
  }
  if (!invoiceColNames.includes('outstanding_amount')) {
    await connection.query("ALTER TABLE invoices ADD COLUMN outstanding_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }

  // Backfill outstanding_amount
  await connection.query("UPDATE invoices SET outstanding_amount = balance_amount WHERE outstanding_amount = 0.00");

  // Check and add columns to orders table
  const [orderCols] = await connection.query("SHOW COLUMNS FROM orders");
  const orderColNames = orderCols.map(c => c.Field);
  if (!orderColNames.includes('purchase_cost')) {
    await connection.query("ALTER TABLE orders ADD COLUMN purchase_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!orderColNames.includes('gross_profit')) {
    await connection.query("ALTER TABLE orders ADD COLUMN gross_profit DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!orderColNames.includes('profit_percentage')) {
    await connection.query("ALTER TABLE orders ADD COLUMN profit_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00");
  }

  // Check and add columns to order_items table
  const [itemCols] = await connection.query("SHOW COLUMNS FROM order_items");
  const itemColNames = itemCols.map(c => c.Field);
  if (!itemColNames.includes('buy_by')) {
    await connection.query("ALTER TABLE order_items ADD COLUMN buy_by ENUM('PACK', 'STRIP') NOT NULL DEFAULT 'PACK'");
  }
  if (!itemColNames.includes('purchase_cost')) {
    await connection.query("ALTER TABLE order_items ADD COLUMN purchase_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!itemColNames.includes('gross_profit')) {
    await connection.query("ALTER TABLE order_items ADD COLUMN gross_profit DECIMAL(10, 2) NOT NULL DEFAULT 0.00");
  }
  if (!itemColNames.includes('profit_percentage')) {
    await connection.query("ALTER TABLE order_items ADD COLUMN profit_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00");
  }
  if (!itemColNames.includes('is_complimentary')) {
    await connection.query("ALTER TABLE order_items ADD COLUMN is_complimentary TINYINT NOT NULL DEFAULT 0");
  }
  if (!itemColNames.includes('offer_reason')) {
    await connection.query("ALTER TABLE order_items ADD COLUMN offer_reason VARCHAR(255) DEFAULT NULL");
  }

  // Backfill existing order items
  await connection.query(`
    UPDATE order_items oi
    JOIN medicines m ON oi.medicine_id = m.medicine_id
    SET oi.purchase_cost = ROUND(oi.quantity * m.purchase_price, 2),
        oi.gross_profit = ROUND(oi.subtotal - (oi.quantity * m.purchase_price), 2),
        oi.profit_percentage = ROUND((oi.subtotal - (oi.quantity * m.purchase_price)) / oi.subtotal * 100, 2)
    WHERE oi.purchase_cost = 0.00
  `);

  // Backfill existing orders
  await connection.query(`
    UPDATE orders o
    SET o.purchase_cost = COALESCE((SELECT SUM(purchase_cost) FROM order_items WHERE order_id = o.order_id), 0.00),
        o.gross_profit = COALESCE((SELECT SUM(gross_profit) FROM order_items WHERE order_id = o.order_id), 0.00),
        o.profit_percentage = ROUND(COALESCE((SELECT SUM(gross_profit) FROM order_items WHERE order_id = o.order_id), 0.00) / o.subtotal * 100, 2)
    WHERE o.purchase_cost = 0.00 AND o.subtotal > 0
  `);

  // Seed ACCOUNTS_MANAGER staff user if not exists
  const [existingAccts] = await connection.query(
    "SELECT user_id FROM users WHERE email = ?",
    ["accounts@rrmedicals.in"]
  );
  if (existingAccts.length === 0) {
    console.log("Seeding ACCOUNTS_MANAGER account...");
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Accounts@123', salt);
    
    const [staffCheck] = await connection.query("SELECT staff_id FROM staff WHERE staff_id = 10");
    let targetStaffId = 10;
    if (staffCheck.length > 0) {
      const [maxStaffRow] = await connection.query("SELECT MAX(staff_id) + 1 as nextId FROM staff");
      targetStaffId = maxStaffRow[0].nextId;
    }
    
    const [userResult] = await connection.query(
      `INSERT INTO users (business_id, email, password_hash, role, account_status, email_verified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['STAFF010', 'accounts@rrmedicals.in', hash, 'ACCOUNTS_MANAGER', 'ACTIVE', 1]
    );
    const userId = userResult.insertId;

    await connection.query(
      `INSERT INTO staff (staff_id, user_id, staff_name, phone, staff_role, status, admin_authority)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [targetStaffId, userId, 'Accounts Manager', '9999999999', 'ACCOUNTS_MANAGER', 'ACTIVE', 0]
    );
    console.log("ACCOUNTS_MANAGER seeded successfully.");
  }

  // Backfill existing orders with invoices
  const [orders] = await connection.query("SELECT * FROM orders");
  for (const order of orders) {
    const [invRows] = await connection.query("SELECT invoice_id FROM invoices WHERE order_id = ?", [order.order_id]);
    if (invRows.length === 0) {
      const invNumber = `INV-${String(order.order_id).padStart(6, '0')}`;
      const invDate = order.order_date || order.created_at;
      const dueDate = new Date(new Date(invDate).getTime() + 15 * 24 * 60 * 60 * 1000);
      
      let paidAmt = 0.00;
      let status = 'Pending';
      
      if (order.status === 'DELIVERED') {
        if (order.order_id % 4 !== 0) {
          paidAmt = order.total_amount;
          status = 'Paid';
        } else {
          status = new Date() > dueDate ? 'Overdue' : 'Pending';
        }
      } else if (order.status === 'CANCELLED' || order.status === 'REJECTED') {
        status = 'Cancelled';
      } else {
        status = new Date() > dueDate ? 'Overdue' : 'Pending';
      }

      const balanceAmt = parseFloat(order.total_amount) - paidAmt;

      const [invResult] = await connection.query(
        `INSERT INTO invoices (invoice_number, order_id, customer_id, invoice_date, due_date, total_amount, paid_amount, balance_amount, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [invNumber, order.order_id, order.customer_id, invDate, dueDate, order.total_amount, paidAmt, balanceAmt, status]
      );
      const invoiceId = invResult.insertId;

      const [ledgerRows] = await connection.query(
        "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
        [order.customer_id]
      );
      let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
      
      runningBalance += parseFloat(order.total_amount);
      
      await connection.query(
        `INSERT INTO customer_ledger (customer_id, date, description, debit, credit, balance)
         VALUES (?, ?, ?, ?, 0.00, ?)`,
        [order.customer_id, invDate, `Invoice ${invNumber} for Order #${order.order_id}`, order.total_amount, runningBalance]
      );

      if (paidAmt > 0) {
        const payDate = new Date(new Date(invDate).getTime() + 1 * 24 * 60 * 60 * 1000);
        await connection.query(
          `INSERT INTO payments (invoice_id, customer_id, amount, payment_date, payment_method, transaction_reference, notes)
           VALUES (?, ?, ?, ?, 'Bank Transfer', ?, 'Auto-seeded payment for delivered order')`,
          [invoiceId, order.customer_id, paidAmt, payDate, `TXN-${String(order.order_id).padStart(6, '0')}`]
        );

        runningBalance -= paidAmt;
        await connection.query(
          `INSERT INTO customer_ledger (customer_id, date, description, debit, credit, balance)
           VALUES (?, ?, ?, 0.00, ?, ?)`,
          [order.customer_id, payDate, `Payment received for Invoice ${invNumber}`, paidAmt, runningBalance]
        );
      }
    }
  }

  // If no invoices exist at all, generate realistic demo invoices/orders
  const [invoiceCountCheck] = await connection.query("SELECT COUNT(*) as count FROM invoices");
  if (invoiceCountCheck[0].count === 0) {
    console.log("No invoices found. Generating realistic demo invoices and orders...");
    const [custs] = await connection.query("SELECT customer_id FROM customers");
    if (custs.length > 0) {
      const demoData = [
        { total: 15450.00, status: 'Paid', daysAgo: 10, payMethod: 'UPI', utr: 'UTR9982736152' },
        { total: 8200.00, status: 'Pending', daysAgo: 5, payMethod: null, utr: null },
        { total: 12500.00, status: 'Partially Paid', daysAgo: 8, paid: 5000.00, payMethod: 'Bank Transfer', utr: 'TXN882731625' },
        { total: 9500.00, status: 'Overdue', daysAgo: 20, payMethod: null, utr: null }
      ];

      for (let i = 0; i < demoData.length; i++) {
        const item = demoData[i];
        const customerId = custs[i % custs.length].customer_id;
        const orderDate = new Date(Date.now() - item.daysAgo * 24 * 60 * 60 * 1000);
        
        // 1. Insert order
        const [ordResult] = await connection.query(
          `INSERT INTO orders (customer_id, order_date, subtotal, gst_amount, total_amount, priority, status)
           VALUES (?, ?, ?, ?, ?, 1, ?)`,
          [customerId, orderDate, item.total / 1.12, (item.total / 1.12) * 0.12, item.total, item.status === 'Paid' ? 'DELIVERED' : 'NEW']
        );
        const orderId = ordResult.insertId;

        // 2. Insert invoice
        const invNumber = `INV-DEMO${String(orderId).padStart(4, '0')}`;
        const dueDate = new Date(orderDate.getTime() + 15 * 24 * 60 * 60 * 1000);
        const paidAmt = item.paid || (item.status === 'Paid' ? item.total : 0.00);
        const balanceAmt = item.total - paidAmt;

        const [invResult] = await connection.query(
          `INSERT INTO invoices (invoice_number, order_id, customer_id, invoice_date, due_date, total_amount, paid_amount, balance_amount, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [invNumber, orderId, customerId, orderDate, dueDate, item.total, paidAmt, balanceAmt, item.status]
        );
        const invoiceId = invResult.insertId;

        // 3. Ledger entry for debit
        const [ledgerRows] = await connection.query(
          "SELECT balance FROM customer_ledger WHERE customer_id = ? ORDER BY date DESC, ledger_id DESC LIMIT 1",
          [customerId]
        );
        let runningBalance = ledgerRows.length > 0 ? parseFloat(ledgerRows[0].balance) : 0.00;
        runningBalance += item.total;

        await connection.query(
          `INSERT INTO customer_ledger (customer_id, date, description, debit, credit, balance)
           VALUES (?, ?, ?, ?, 0.00, ?)`,
          [customerId, orderDate, `Demo Invoice ${invNumber}`, item.total, runningBalance]
        );

        // 4. If paid amount > 0, insert payment and ledger entry for credit
        if (paidAmt > 0) {
          const payDate = new Date(orderDate.getTime() + 1 * 24 * 60 * 60 * 1000);
          await connection.query(
            `INSERT INTO payments (invoice_id, customer_id, amount, payment_date, payment_method, transaction_reference, notes, status)
             VALUES (?, ?, ?, ?, ?, ?, 'Demo payment seed', 'Approved')`,
            [invoiceId, customerId, paidAmt, payDate, item.payMethod || 'UPI', item.utr || 'UTR12345678']
          );

          runningBalance -= paidAmt;
          await connection.query(
            `INSERT INTO customer_ledger (customer_id, date, description, debit, credit, balance)
             VALUES (?, ?, ?, 0.00, ?, ?)`,
            [customerId, payDate, `Demo Payment received for Invoice ${invNumber}`, paidAmt, runningBalance]
          );
        }
      }
      console.log("Demo invoices seeded successfully.");
    }
  }

  // Seed second SUPER_ADMIN account (ADMIN002) if it does not exist
  const [existingSuper] = await connection.query(
    "SELECT user_id FROM users WHERE email = ?",
    ["admin2@rrmedicals.in"]
  );

  if (existingSuper.length === 0) {
    console.log("Seeding second SUPER_ADMIN account ADMIN002...");
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Admin@123', salt);

    // Check if staff_id = 2 exists
    const [staffCheck] = await connection.query(
      "SELECT staff_id FROM staff WHERE staff_id = 2"
    );

    if (staffCheck.length > 0) {
      await connection.query("SET FOREIGN_KEY_CHECKS = 0");
      await connection.query(
        "UPDATE staff SET staff_id = staff_id + 1 WHERE staff_id >= 2 ORDER BY staff_id DESC"
      );
      await connection.query(
        "UPDATE deliveries SET assigned_staff_id = assigned_staff_id + 1 WHERE assigned_staff_id >= 2"
      );
      await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    }

    const [userResult] = await connection.query(
      `INSERT INTO users (business_id, email, password_hash, role, account_status, email_verified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['ADMIN002', 'admin2@rrmedicals.in', hash, 'SUPER_ADMIN', 'ACTIVE', 1]
    );
    const userId = userResult.insertId;

    await connection.query(
      `INSERT INTO staff (staff_id, user_id, staff_name, phone, staff_role, status, admin_authority)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [2, userId, 'Admin 2', 'N/A', 'SUPER_ADMIN', 'ACTIVE', 0]
    );

    await connection.query(
      `INSERT INTO activity_logs (user_name, role, module, action, reference_id, description, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['System Migration', 'SUPER_ADMIN', 'Staff', 'Create', 2, 'SUPER_ADMIN account ADMIN002 created.', '127.0.0.1']
    );

    console.log("Second SUPER_ADMIN account ADMIN002 seeded successfully.");
  }

  // Create support_tickets table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS support_tickets (
      ticket_id INT AUTO_INCREMENT PRIMARY KEY,
      ticket_number VARCHAR(50) UNIQUE NOT NULL,
      customer_id INT NOT NULL,
      subject VARCHAR(255) NOT NULL,
      category ENUM('Order Issue', 'Payment', 'Delivery', 'Product Availability', 'Damaged Medicine', 'Return / Replacement', 'Account Issue', 'Technical Support', 'Other') NOT NULL,
      priority ENUM('Low', 'Medium', 'High', 'Urgent') NOT NULL,
      status ENUM('Open', 'In Progress', 'Waiting for Customer', 'Resolved', 'Closed') DEFAULT 'Open',
      assigned_staff_id INT DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_staff_id) REFERENCES staff(staff_id) ON DELETE SET NULL
    )
  `);

  // Create support_messages table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS support_messages (
      message_id INT AUTO_INCREMENT PRIMARY KEY,
      ticket_id INT NOT NULL,
      sender_type ENUM('CUSTOMER', 'ADMIN') NOT NULL,
      sender_user_id INT NOT NULL,
      message_text TEXT NOT NULL,
      attachment_path VARCHAR(255) DEFAULT NULL,
      status ENUM('sent', 'delivered', 'read') DEFAULT 'sent',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES support_tickets(ticket_id) ON DELETE CASCADE,
      FOREIGN KEY (sender_user_id) REFERENCES users(user_id) ON DELETE CASCADE
    )
  `);

  // Create support_ticket_timeline table if not exists
  await connection.query(`
    CREATE TABLE IF NOT EXISTS support_ticket_timeline (
      timeline_id INT AUTO_INCREMENT PRIMARY KEY,
      ticket_id INT NOT NULL,
      event_type VARCHAR(50) NOT NULL,
      event_description VARCHAR(255) NOT NULL,
      created_by_name VARCHAR(100) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES support_tickets(ticket_id) ON DELETE CASCADE
    )
  `);

  // Auto-close resolved tickets after 15 days of inactivity
  const [autoCloseResult] = await connection.query(`
    UPDATE support_tickets 
    SET status = 'Closed', updated_at = CURRENT_TIMESTAMP
    WHERE status = 'Resolved' 
      AND updated_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 15 DAY)
  `);
  if (autoCloseResult.affectedRows > 0) {
    console.log(`Auto-closed ${autoCloseResult.affectedRows} inactive resolved tickets.`);
  }

  // Seed support center dummy tickets
  const [custRows] = await connection.query("SELECT customer_id, business_name FROM customers LIMIT 1");
  if (custRows.length > 0) {
    const customerId = custRows[0].customer_id;
    const customerName = custRows[0].business_name;
    const [tktCheck] = await connection.query("SELECT ticket_id FROM support_tickets LIMIT 1");
    if (tktCheck.length === 0) {
      console.log("Seeding dummy support tickets...");
      
      // Ticket 1: Order Issue - Open
      const tkt1No = `RR-2026-000001`;
      const [res1] = await connection.query(
        `INSERT INTO support_tickets (ticket_number, customer_id, subject, category, priority, status)
         VALUES (?, ?, ?, 'Order Issue', 'High', 'Open')`,
        [tkt1No, customerId, 'Delay in processing Order #12']
      );
      await connection.query(
        `INSERT INTO support_messages (ticket_id, sender_type, sender_user_id, message_text, status)
         VALUES (?, 'CUSTOMER', (SELECT user_id FROM customers WHERE customer_id = ?), ?, 'sent')`,
        [res1.insertId, customerId, 'Hi, I placed Order #12 three days ago but the status is still showing as NEW. Can someone please look into this?']
      );
      await connection.query(
        `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
         VALUES (?, 'CREATED', 'Ticket created by customer.', ?)`,
        [res1.insertId, customerName]
      );

      // Ticket 2: Product Availability - In Progress
      const tkt2No = `RR-2026-000002`;
      const [res2] = await connection.query(
        `INSERT INTO support_tickets (ticket_number, customer_id, subject, category, priority, status, assigned_staff_id)
         VALUES (?, ?, ?, 'Product Availability', 'Medium', 'In Progress', 2)`,
        [tkt2No, customerId, 'Paracetamol bulk pack availability date', 2]
      );
      await connection.query(
        `INSERT INTO support_messages (ticket_id, sender_type, sender_user_id, message_text, status)
         VALUES (?, 'CUSTOMER', (SELECT user_id FROM customers WHERE customer_id = ?), ?, 'read')`,
        [res2.insertId, customerId, 'We need to order 500 packs of Paracetamol 650mg but it is currently showing OUT OF STOCK. When is the next batch arriving?']
      );
      await connection.query(
        `INSERT INTO support_messages (ticket_id, sender_type, sender_user_id, message_text, status)
         VALUES (?, 'ADMIN', 1, ?, 'read')`,
        [res2.insertId, 'Thank you for reaching out. We have assigned this to our Inventory Manager. Our next batch is undergoing quality analysis and should be available by Friday.']
      );
      await connection.query(
        `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
         VALUES (?, 'CREATED', 'Ticket created by customer.', ?)`,
        [res2.insertId, customerName]
      );
      await connection.query(
        `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
         VALUES (?, 'ASSIGNED', 'Ticket assigned to Inventory Manager.', 'System')`,
        [res2.insertId]
      );
      await connection.query(
        `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
         VALUES (?, 'REPLIED', 'Admin replied to query.', 'Admin 2')`,
        [res2.insertId]
      );
      
      console.log("Support tickets dummy seed completed.");
    }

    // Drop existing tables to rebuild from scratch
    await connection.query("DROP TABLE IF EXISTS order_offers");
    await connection.query("DROP TABLE IF EXISTS offers_config");

    // Create offers_config table
    await connection.query(`
      CREATE TABLE offers_config (
        offer_config_id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        offer_type VARCHAR(50) NOT NULL DEFAULT 'AUTOMATIC',
        rule_type VARCHAR(50) NOT NULL,
        buy_medicine_id INT DEFAULT NULL,
        buy_qty INT DEFAULT NULL,
        spend_amount DECIMAL(15,2) DEFAULT NULL,
        free_medicine_id INT DEFAULT NULL,
        free_qty INT DEFAULT NULL,
        priority INT DEFAULT 1,
        start_date DATE DEFAULT NULL,
        end_date DATE DEFAULT NULL,
        status VARCHAR(20) DEFAULT 'ACTIVE',
        created_by INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        description TEXT DEFAULT NULL,
        customer_type VARCHAR(100) DEFAULT NULL,
        customer_id INT DEFAULT NULL,
        FOREIGN KEY (free_medicine_id) REFERENCES medicines(medicine_id) ON DELETE CASCADE,
        FOREIGN KEY (buy_medicine_id) REFERENCES medicines(medicine_id) ON DELETE SET NULL,
        FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE SET NULL
      )
    `);

    // Create order_offers table
    await connection.query(`
      CREATE TABLE order_offers (
        order_offer_id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT NOT NULL,
        offer_config_id INT DEFAULT NULL,
        medicine_id INT NOT NULL,
        quantity INT NOT NULL,
        estimated_cost DECIMAL(15,2) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        notes TEXT DEFAULT NULL,
        applied_by INT DEFAULT NULL,
        batch_id INT DEFAULT NULL,
        batch_number VARCHAR(100) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
        FOREIGN KEY (medicine_id) REFERENCES medicines(medicine_id) ON DELETE CASCADE,
        FOREIGN KEY (offer_config_id) REFERENCES offers_config(offer_config_id) ON DELETE SET NULL
      )
    `);

    // Seed default automatic offer rules
    const [existingConfigs] = await connection.query("SELECT COUNT(*) as count FROM offers_config");
    if (existingConfigs[0].count === 0) {
      // Find Paracetamol and Cetirizine IDs to link correctly
      const [doloRows] = await connection.query("SELECT medicine_id FROM medicines WHERE medicine_name LIKE '%Paracetamol%' LIMIT 1");
      const [cetirizineRows] = await connection.query("SELECT medicine_id FROM medicines WHERE medicine_name LIKE '%Cetirizine%' LIMIT 1");
      
      const doloId = doloRows.length > 0 ? doloRows[0].medicine_id : null;
      const cetirizineId = cetirizineRows.length > 0 ? cetirizineRows[0].medicine_id : null;

      if (doloId && cetirizineId) {
        // Rule 1: Buy 20 Paracetamol 650mg Get 5 Cetirizine FREE
        await connection.query(`
          INSERT INTO offers_config (title, rule_type, buy_medicine_id, buy_qty, free_medicine_id, free_qty)
          VALUES ('Buy 20 Paracetamol 650mg Get 5 Cetirizine FREE', 'BUY_X_GET_Y_FREE', ?, 20, ?, 5)
        `, [doloId, cetirizineId]);
        
        // Rule 2: Spend ₹50,000 Get 2 ORS Boxes FREE (using Cetirizine as fallback free product)
        const [orsRows] = await connection.query("SELECT medicine_id FROM medicines WHERE medicine_name LIKE '%ORS%' LIMIT 1");
        const freeGiftId = orsRows.length > 0 ? orsRows[0].medicine_id : cetirizineId;
        
        await connection.query(`
          INSERT INTO offers_config (title, rule_type, spend_amount, free_medicine_id, free_qty)
          VALUES ('Spend ₹50,000 Get 2 Complimentary Gifts FREE', 'SPEND_X_GET_Y_FREE', 50000.00, ?, 2)
        `, [freeGiftId]);
        
        console.log("Predefined B2B automatic offer rules seeded successfully.");
      }
    }
  }

  connection.release();
} catch (error) {
  console.error('Error connecting to the database:', error.message);
}

export default pool;
