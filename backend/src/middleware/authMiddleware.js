import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import db from '../config/database.js';

dotenv.config();

let lastOverdueCheckTime = 0;

async function runSmartPaymentAutomation() {
  try {
    // 1. Automatically update invoices that are past their due date to Overdue
    await db.query(`
      UPDATE invoices 
      SET status = 'Overdue' 
      WHERE status IN ('Pending', 'Partially Paid') 
        AND due_date < CURRENT_TIMESTAMP
    `);

    // 2. Fetch all unpaid/overdue/pending invoices to check notifications
    const [invoices] = await db.query(`
      SELECT invoice_id, invoice_number, customer_id, due_date, status, balance_amount, total_amount
      FROM invoices 
      WHERE status IN ('Pending', 'Partially Paid', 'Overdue')
    `);

    const [acctsUsers] = await db.query(
      "SELECT user_id FROM users WHERE role = 'ACCOUNTS_MANAGER' AND account_status = 'ACTIVE'"
    );
    const acctsUserId = acctsUsers.length > 0 ? acctsUsers[0].user_id : null;

    const today = new Date();
    today.setHours(0,0,0,0);

    for (const inv of invoices) {
      const dueDate = new Date(inv.due_date);
      dueDate.setHours(0,0,0,0);

      const diffTime = dueDate.getTime() - today.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      let notificationType = null;
      let notificationTitle = '';
      let notificationMessage = '';

      if (diffDays === 7) {
        notificationType = 'WARNING';
        notificationTitle = `Payment Due Warning: 7 Days Remaining`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is due in 7 days.`;
      } else if (diffDays === 3) {
        notificationType = 'WARNING';
        notificationTitle = `Payment Due Warning: 3 Days Remaining`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is due in 3 days.`;
      } else if (diffDays === 0) {
        notificationType = 'WARNING';
        notificationTitle = `Invoice Due Today: ${inv.invoice_number}`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is due today.`;
      } else if (diffDays === -1) {
        notificationType = 'ERROR';
        notificationTitle = `Invoice Overdue: 1 Day`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is overdue by 1 day.`;
      } else if (diffDays === -3) {
        notificationType = 'ERROR';
        notificationTitle = `Invoice Overdue: 3 Days`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is overdue by 3 days.`;
      } else if (diffDays === -7) {
        notificationType = 'ERROR';
        notificationTitle = `Invoice Overdue: 7 Days`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is overdue by 7 days.`;
      } else if (diffDays === -15) {
        notificationType = 'ERROR';
        notificationTitle = `Invoice Overdue: 15 Days`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is overdue by 15 days.`;
      } else if (diffDays === -30) {
        notificationType = 'ERROR';
        notificationTitle = `Invoice Overdue: 30 Days`;
        notificationMessage = `Invoice ${inv.invoice_number} for amount ₹${parseFloat(inv.balance_amount).toFixed(2)} is overdue by 30 days.`;
      }

      if (notificationType) {
        const [custUser] = await db.query(
          "SELECT user_id FROM customers WHERE customer_id = ?",
          [inv.customer_id]
        );
        if (custUser.length > 0) {
          const custUserId = custUser[0].user_id;

          const [exists] = await db.query(
            "SELECT notification_id FROM notifications WHERE user_id = ? AND title = ?",
            [custUserId, notificationTitle]
          );

          if (exists.length === 0) {
            await db.query(
              `INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)`,
              [custUserId, notificationTitle, notificationMessage, notificationType]
            );

            if (acctsUserId) {
              await db.query(
                `INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)`,
                [acctsUserId, `Customer Payment Alert: ${notificationTitle}`, `Customer (ID: ${inv.customer_id}) alert: ${notificationMessage}`, notificationType]
              );
            }
          }
        }
      }
    }
  } catch (err) {
    console.error("Smart payment automation background task failed:", err);
  }
}

export const protect = async (req, res, next) => {
  let token;

  // Run payment due date and status updates throttle-cached in background
  if (Date.now() - lastOverdueCheckTime > 3600000) {
    lastOverdueCheckTime = Date.now();
    runSmartPaymentAutomation().catch(err => console.error(err));
  }

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'rrmedicalagency_secret_jwt_key_2026_dsa');

      let adminAuthority = 0;
      let delegatedByName = null;
      let delegatedAt = null;

      // Query database dynamically on each request for fresh delegation status
      if (decoded.staff_id) {
        const [staffRows] = await db.query(
          'SELECT admin_authority, delegated_by_name, delegated_at FROM staff WHERE staff_id = ?',
          [decoded.staff_id]
        );
        if (staffRows.length > 0) {
          adminAuthority = staffRows[0].admin_authority || 0;
          delegatedByName = staffRows[0].delegated_by_name || null;
          delegatedAt = staffRows[0].delegated_at || null;
        }
      }

      // Set user details in request
      req.user = {
        user_id: decoded.user_id,
        business_id: decoded.business_id,
        email: decoded.email,
        role: decoded.role,
        secondary_role: decoded.secondary_role,
        account_status: decoded.account_status,
        customer_id: decoded.customer_id,
        staff_id: decoded.staff_id,
        admin_authority: adminAuthority,
        delegated_by_name: delegatedByName,
        delegated_at: delegatedAt
      };

      // Check if user is blocked
      if (req.user.account_status === 'BLOCKED') {
        return res.status(403).json({ 
          message: 'Your business account is currently blocked. Contact RR MEDICAL AGENCY.' 
        });
      }

      next();
    } catch (error) {
      console.error('Auth token validation failed:', error.message);
      return res.status(401).json({ message: 'Not authorized, token validation failed.' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided.' });
  }
};

export default protect;
