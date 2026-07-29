import db from '../config/database.js';
import notificationService from '../services/notificationService.js';
import activityLogService from '../services/activityLogService.js';

// Helper to log simulated email notifications
const logSimulatedEmail = (toEmail, subjectText, ticketNumber, ticketSubject, latestMessage, currentStatus) => {
  console.log(`
========================================================================
[SIMULATED EMAIL NOTIFICATION]
To: ${toEmail}
Subject: ${subjectText}
------------------------------------------------------------------------
Ticket Number: ${ticketNumber}
Subject: ${ticketSubject}
Latest Update: ${latestMessage}
Current Status: ${currentStatus}
Link: http://localhost:3000/${toEmail.includes('rrmedicals') ? 'admin' : 'user'}/support?id=${ticketNumber}
========================================================================
  `);
};

// Helper to validate category restrictions for staff roles
const getRestrictedCategories = (role) => {
  if (role === 'ACCOUNTS_MANAGER') {
    return ['Payment', 'Account Issue'];
  }
  if (role === 'ORDER_MANAGER') {
    return ['Order Issue', 'Return / Replacement'];
  }
  if (role === 'INVENTORY_MANAGER') {
    return ['Product Availability', 'Damaged Medicine'];
  }
  if (role === 'DELIVERY_MANAGER') {
    return ['Delivery'];
  }
  return null; // No restrictions for SUPER_ADMIN, ADMIN, or CUSTOMER (validated by customer_id instead)
};

export const createTicket = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { subject, category, priority, message } = req.body;
    const customerId = req.user.customer_id;
    const attachmentPath = req.file ? `/uploads/support/${req.file.filename}` : null;

    // Fetch customer details
    const [custRows] = await connection.query(
      'SELECT business_name, user_id, email FROM customers WHERE customer_id = ?',
      [customerId]
    );
    if (custRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Customer details not found.' });
    }
    const customer = custRows[0];

    // Generate ticket number
    const [maxIdRow] = await connection.query('SELECT COALESCE(MAX(ticket_id), 0) + 1 as nextId FROM support_tickets');
    const nextId = maxIdRow[0].nextId;
    const ticketNumber = `RR-${new Date().getFullYear()}-${String(nextId).padStart(6, '0')}`;

    // Auto-assignment based on ticket category
    let assignedStaffId = null;
    let assignedRole = null;
    if (category === 'Payment' || category === 'Account Issue') {
      assignedRole = 'ACCOUNTS_MANAGER';
    } else if (category === 'Order Issue' || category === 'Return / Replacement') {
      assignedRole = 'ORDER_MANAGER';
    } else if (category === 'Delivery') {
      assignedRole = 'DELIVERY_MANAGER';
    } else if (category === 'Product Availability' || category === 'Damaged Medicine') {
      assignedRole = 'INVENTORY_MANAGER';
    } else {
      assignedRole = 'SUPER_ADMIN';
    }

    const [staffRows] = await connection.query(
      "SELECT staff_id FROM staff WHERE staff_role = ? AND status = 'ACTIVE' LIMIT 1",
      [assignedRole]
    );
    if (staffRows.length > 0) {
      assignedStaffId = staffRows[0].staff_id;
    }

    // Insert ticket with auto-assigned staff
    const [tktResult] = await connection.query(
      `INSERT INTO support_tickets (ticket_number, customer_id, subject, category, priority, status, assigned_staff_id)
       VALUES (?, ?, ?, ?, ?, 'Open', ?)`,
      [ticketNumber, customerId, subject, category, priority, assignedStaffId]
    );
    const ticketId = tktResult.insertId;

    // Insert first message
    await connection.query(
      `INSERT INTO support_messages (ticket_id, sender_type, sender_user_id, message_text, attachment_path, status)
       VALUES (?, 'CUSTOMER', ?, ?, ?, 'sent')`,
      [ticketId, req.user.user_id, message, attachmentPath]
    );

    // Insert timeline record
    await connection.query(
      `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
       VALUES (?, 'CREATED', 'Ticket created by customer.', ?)`,
      [ticketId, customer.business_name]
    );

    // If auto-assigned, log in timeline
    if (assignedStaffId) {
      const [staffDetails] = await connection.query('SELECT staff_name FROM staff WHERE staff_id = ?', [assignedStaffId]);
      const staffName = staffDetails[0]?.staff_name || 'Staff Specialist';
      await connection.query(
        `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
         VALUES (?, 'ASSIGNED', ?, 'System')`,
        [ticketId, `Ticket auto-assigned to ${staffName} based on category.`]
      );
    }

    // Send Admin Notification
    await notificationService.createNotification(
      null,
      'Support Ticket Created',
      `New Ticket ${ticketNumber} created by ${customer.business_name} regarding ${category}.`,
      'INFO'
    );

    // Send Customer Notification
    await notificationService.createNotification(
      req.user.user_id,
      'Ticket Created Successfully',
      `Your support ticket ${ticketNumber} has been received. Status: Open.`,
      'SUCCESS'
    );

    // Simulated Email to Customer
    logSimulatedEmail(
      customer.email,
      `Support Ticket Received - ${ticketNumber}`,
      ticketNumber,
      subject,
      message,
      'Open'
    );

    // Simulated Email to Admin Team
    logSimulatedEmail(
      'support@rrmedicals.in',
      `[New Support Ticket] ${ticketNumber} - ${subject}`,
      ticketNumber,
      subject,
      `Created by ${customer.business_name}: ${message}`,
      'Open'
    );

    // Log Activity
    await activityLogService.log(
      req,
      'Customer',
      'Support Ticket Created',
      ticketId,
      `Support ticket ${ticketNumber} created by customer.`
    );

    await connection.commit();
    res.status(201).json({
      message: 'Ticket created successfully.',
      ticket_id: ticketId,
      ticket_number: ticketNumber
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const getTickets = async (req, res, next) => {
  try {
    let query = `
      SELECT t.*, c.business_name, c.contact_person, s.staff_name as assigned_staff_name
      FROM support_tickets t
      JOIN customers c ON t.customer_id = c.customer_id
      LEFT JOIN staff s ON t.assigned_staff_id = s.staff_id
    `;
    const params = [];
    const conditions = [];

    // Filter by ownership if Customer
    if (req.user.role === 'USER') {
      conditions.push('t.customer_id = ?');
      params.push(req.user.customer_id);
    } else {
      // Staff Role Restrictions
      const restrictedCats = getRestrictedCategories(req.user.role);
      if (restrictedCats) {
        conditions.push('t.category IN (?)');
        params.push(restrictedCats);
      }
    }

    // Filters
    if (req.query.status) {
      conditions.push('t.status = ?');
      params.push(req.query.status);
    }
    if (req.query.priority) {
      conditions.push('t.priority = ?');
      params.push(req.query.priority);
    }
    if (req.query.category) {
      conditions.push('t.category = ?');
      params.push(req.query.category);
    }
    if (req.query.assignedStaffId) {
      conditions.push('t.assigned_staff_id = ?');
      params.push(req.query.assignedStaffId);
    }

    // Search query (number, name, subject)
    if (req.query.search) {
      const term = `%${req.query.search}%`;
      conditions.push('(t.ticket_number LIKE ? OR c.business_name LIKE ? OR t.subject LIKE ?)');
      params.push(term, term, term);
    }

    // Date Range Filters
    if (req.query.startDate && req.query.endDate) {
      conditions.push('t.created_at BETWEEN ? AND ?');
      params.push(req.query.startDate, req.query.endDate);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.updated_at DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getTicketById = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params; // ticket_id OR ticket_number
    let isNumId = !isNaN(parseInt(id)) && String(parseInt(id)) === id;

    let ticketQuery = `
      SELECT t.*, c.business_name, c.contact_person, c.email as customer_email, s.staff_name as assigned_staff_name
      FROM support_tickets t
      JOIN customers c ON t.customer_id = c.customer_id
      LEFT JOIN staff s ON t.assigned_staff_id = s.staff_id
    `;
    
    if (isNumId) {
      ticketQuery += ' WHERE t.ticket_id = ?';
    } else {
      ticketQuery += ' WHERE t.ticket_number = ?';
    }

    const [tktRows] = await connection.query(ticketQuery, [id]);
    if (tktRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    const ticket = tktRows[0];

    // Security validation: ownership
    if (req.user.role === 'USER' && ticket.customer_id !== req.user.customer_id) {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Access denied.' });
    }

    // Security validation: category restrictions for managers
    const restrictedCats = getRestrictedCategories(req.user.role);
    if (req.user.role !== 'USER' && restrictedCats && !restrictedCats.includes(ticket.category)) {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Access denied to this category of support tickets.' });
    }

    // Fetch messages
    const [messages] = await connection.query(
      `SELECT m.*, u.email as sender_email, 
              CASE WHEN m.sender_type = 'CUSTOMER' THEN c.business_name ELSE COALESCE(st.staff_name, 'Support Admin') END as sender_name
       FROM support_messages m
       JOIN users u ON m.sender_user_id = u.user_id
       LEFT JOIN customers c ON m.sender_type = 'CUSTOMER' AND c.user_id = u.user_id
       LEFT JOIN staff st ON m.sender_type = 'ADMIN' AND st.user_id = u.user_id
       WHERE m.ticket_id = ?
       ORDER BY m.created_at ASC`,
      [ticket.ticket_id]
    );

    // Mark messages sent by opposite party as read
    const oppositeSenderType = req.user.role === 'USER' ? 'ADMIN' : 'CUSTOMER';
    await connection.query(
      `UPDATE support_messages 
       SET status = 'read' 
       WHERE ticket_id = ? AND sender_type = ? AND status != 'read'`,
      [ticket.ticket_id, oppositeSenderType]
    );

    // Fetch timeline history
    const [timeline] = await connection.query(
      'SELECT * FROM support_ticket_timeline WHERE ticket_id = ? ORDER BY created_at ASC',
      [ticket.ticket_id]
    );

    await connection.commit();
    res.json({ ticket, messages, timeline });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const addMessage = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { ticketId, messageText } = req.body;
    const senderType = req.user.role === 'USER' ? 'CUSTOMER' : 'ADMIN';
    const attachmentPath = req.file ? `/uploads/support/${req.file.filename}` : null;

    // Fetch ticket details
    const [tktRows] = await connection.query(
      `SELECT t.*, c.business_name, c.email as customer_email, c.user_id as customer_user_id
       FROM support_tickets t
       JOIN customers c ON t.customer_id = c.customer_id
       WHERE t.ticket_id = ?`,
      [ticketId]
    );
    if (tktRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Ticket not found.' });
    }

    const ticket = tktRows[0];

    // Security validation: ownership
    if (req.user.role === 'USER' && ticket.customer_id !== req.user.customer_id) {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Access denied.' });
    }

    // Security validation: category restrictions for staff managers
    const restrictedCats = getRestrictedCategories(req.user.role);
    if (req.user.role !== 'USER' && restrictedCats && !restrictedCats.includes(ticket.category)) {
      await connection.rollback();
      return res.status(403).json({ message: 'Forbidden: Access denied to this category.' });
    }

    // Insert message row
    const [msgResult] = await connection.query(
      `INSERT INTO support_messages (ticket_id, sender_type, sender_user_id, message_text, attachment_path, status)
       VALUES (?, ?, ?, ?, ?, 'sent')`,
      [ticketId, senderType, req.user.user_id, messageText, attachmentPath]
    );

    // Fetch sender display name
    let senderName = 'Support Admin';
    if (senderType === 'CUSTOMER') {
      senderName = ticket.business_name;
    } else {
      const [staffRows] = await connection.query('SELECT staff_name FROM staff WHERE user_id = ?', [req.user.user_id]);
      if (staffRows.length > 0) senderName = staffRows[0].staff_name;
    }

    // Add Timeline event
    await connection.query(
      `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
       VALUES (?, 'REPLIED', 'New reply added.', ?)`,
      [ticketId, senderName]
    );

    // Update ticket status
    let nextStatus = ticket.status;
    if (senderType === 'CUSTOMER') {
      // Reopen closed/resolved tickets if customer replies, or mark Open
      if (ticket.status === 'Closed' || ticket.status === 'Resolved') {
        nextStatus = 'Open';
        await connection.query(
          `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
           VALUES (?, 'REOPENED', 'Ticket reopened by customer reply.', ?)`,
          [ticketId, senderName]
        );
      }
    } else {
      // Admin replied, mark Waiting for Customer
      nextStatus = 'Waiting for Customer';
    }

    await connection.query(
      'UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE ticket_id = ?',
      [nextStatus, ticketId]
    );

    // Send notifications and simulated emails
    if (senderType === 'CUSTOMER') {
      // Notify Admin
      await notificationService.createNotification(
        null,
        'Support Ticket Message',
        `New reply on ticket ${ticket.ticket_number} from ${ticket.business_name}.`,
        'INFO'
      );

      // Email Admin
      logSimulatedEmail(
        'support@rrmedicals.in',
        `[New Reply] ${ticket.ticket_number} - ${ticket.subject}`,
        ticket.ticket_number,
        ticket.subject,
        messageText,
        nextStatus
      );
    } else {
      // Notify Customer
      await notificationService.createNotification(
        ticket.customer_user_id,
        'Support Support Reply',
        `Admin has replied to support ticket ${ticket.ticket_number}.`,
        'INFO'
      );

      // Email Customer
      logSimulatedEmail(
        ticket.customer_email,
        `New Reply received on Support Ticket ${ticket.ticket_number}`,
        ticket.ticket_number,
        ticket.subject,
        messageText,
        nextStatus
      );
    }

    // Log Activity
    await activityLogService.log(
      req,
      'Support',
      'Message Added',
      ticketId,
      `New message posted to support ticket ${ticket.ticket_number} by ${senderType.toLowerCase()}.`
    );

    await connection.commit();
    res.status(201).json({
      message: 'Message added successfully.',
      messageId: msgResult.insertId,
      nextStatus
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const updateTicketStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Open', 'In Progress', 'Waiting for Customer', 'Resolved', 'Closed'

    const [tktRows] = await db.query(
      `SELECT t.*, c.business_name, c.email as customer_email, c.user_id as customer_user_id
       FROM support_tickets t
       JOIN customers c ON t.customer_id = c.customer_id
       WHERE t.ticket_id = ?`,
      [id]
    );
    if (tktRows.length === 0) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }
    const ticket = tktRows[0];

    // Security validation: Customers can only set status to 'Closed' (closing their own ticket)
    if (req.user.role === 'USER') {
      if (ticket.customer_id !== req.user.customer_id) {
        return res.status(403).json({ message: 'Forbidden: Access denied.' });
      }
      if (status !== 'Closed') {
        return res.status(400).json({ message: 'Customers are only permitted to close tickets.' });
      }
    } else {
      // Category check for staff
      const restrictedCats = getRestrictedCategories(req.user.role);
      if (restrictedCats && !restrictedCats.includes(ticket.category)) {
        return res.status(403).json({ message: 'Forbidden: Access denied to this category.' });
      }
    }

    await db.query(
      'UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE ticket_id = ?',
      [status, id]
    );

    // Fetch user display name
    let changerName = 'Support Admin';
    if (req.user.role === 'USER') {
      changerName = ticket.business_name;
    } else {
      const [staffRows] = await db.query('SELECT staff_name FROM staff WHERE user_id = ?', [req.user.user_id]);
      if (staffRows.length > 0) changerName = staffRows[0].staff_name;
    }

    // Add Timeline Event
    const eventType = status === 'Closed' ? 'CLOSED' : (status === 'Resolved' ? 'RESOLVED' : 'STATUS_CHANGE');
    await db.query(
      `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
       VALUES (?, ?, ?, ?)`,
      [id, eventType, `Ticket status changed to ${status}.`, changerName]
    );

    // Notification to Customer
    await notificationService.createNotification(
      ticket.customer_user_id,
      'Support Ticket Updated',
      `Your support ticket ${ticket.ticket_number} status has been updated to ${status}.`,
      'INFO'
    );

    // Simulated email
    logSimulatedEmail(
      ticket.customer_email,
      `Support Ticket Update: ${ticket.ticket_number} is now ${status}`,
      ticket.ticket_number,
      ticket.subject,
      `The ticket status has been changed to: ${status}.`,
      status
    );

    // Log Activity
    await activityLogService.log(
      req,
      'Support',
      'Status Changed',
      id,
      `Support ticket ${ticket.ticket_number} status changed to ${status}.`
    );

    res.json({ message: `Ticket status successfully updated to ${status}.` });
  } catch (error) {
    next(error);
  }
};

export const assignTicket = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { assignedStaffId } = req.body;

    const [tktRows] = await db.query(
      `SELECT t.*, c.business_name, c.email as customer_email, c.user_id as customer_user_id
       FROM support_tickets t
       JOIN customers c ON t.customer_id = c.customer_id
       WHERE t.ticket_id = ?`,
      [id]
    );
    if (tktRows.length === 0) {
      return res.status(404).json({ message: 'Ticket not found.' });
    }
    const ticket = tktRows[0];

    // Staff Category verification
    const restrictedCats = getRestrictedCategories(req.user.role);
    if (restrictedCats && !restrictedCats.includes(ticket.category)) {
      return res.status(403).json({ message: 'Forbidden: Access denied to this category.' });
    }

    // Fetch staff name
    const [staffRows] = await db.query('SELECT staff_name, phone FROM staff WHERE staff_id = ?', [assignedStaffId]);
    if (staffRows.length === 0) {
      return res.status(404).json({ message: 'Staff member not found.' });
    }
    const staff = staffRows[0];

    await db.query(
      'UPDATE support_tickets SET assigned_staff_id = ?, updated_at = CURRENT_TIMESTAMP WHERE ticket_id = ?',
      [assignedStaffId, id]
    );

    // Add Timeline Event
    await db.query(
      `INSERT INTO support_ticket_timeline (ticket_id, event_type, event_description, created_by_name)
       VALUES (?, 'ASSIGNED', ?, 'Support Admin')`,
      [id, `Ticket assigned to ${staff.staff_name}.`]
    );

    // Log Activity
    await activityLogService.log(
      req,
      'Support',
      'Ticket Assigned',
      id,
      `Support ticket ${ticket.ticket_number} assigned to ${staff.staff_name}.`
    );

    res.json({ message: `Ticket successfully assigned to ${staff.staff_name}.` });
  } catch (error) {
    next(error);
  }
};

export const getSupportDashboardStats = async (req, res, next) => {
  try {
    const isCustomer = req.user.role === 'USER';
    let conditions = [];
    const params = [];

    if (isCustomer) {
      conditions.push('customer_id = ?');
      params.push(req.user.customer_id);

      // Customer stats: Open, Waiting for Customer (Waiting for Reply), Resolved, Unread messages count
      const [openRows] = await db.query(`SELECT COUNT(*) as count FROM support_tickets WHERE status = 'Open' AND customer_id = ?`, [req.user.customer_id]);
      const [waitingRows] = await db.query(`SELECT COUNT(*) as count FROM support_tickets WHERE status = 'Waiting for Customer' AND customer_id = ?`, [req.user.customer_id]);
      const [resolvedRows] = await db.query(`SELECT COUNT(*) as count FROM support_tickets WHERE status = 'Resolved' AND customer_id = ?`, [req.user.customer_id]);
      const [unreadRows] = await db.query(`
        SELECT COUNT(m.message_id) as count 
        FROM support_messages m
        JOIN support_tickets t ON m.ticket_id = t.ticket_id
        WHERE t.customer_id = ? AND m.sender_type = 'ADMIN' AND m.status != 'read'`, 
        [req.user.customer_id]
      );

      res.json({
        openTickets: openRows[0].count,
        waitingForReply: waitingRows[0].count,
        resolvedTickets: resolvedRows[0].count,
        unreadCount: unreadRows[0].count
      });
    } else {
      // Admin / Staff stats
      const restrictedCats = getRestrictedCategories(req.user.role);
      let restrictedClause = '';
      if (restrictedCats) {
        restrictedClause = ' AND category IN (?)';
        params.push(restrictedCats);
      }

      const queryForStatus = async (status) => {
        const q = `SELECT COUNT(*) as count FROM support_tickets WHERE status = ? ${restrictedClause}`;
        const [rows] = await db.query(q, [status, ...params]);
        return rows[0].count;
      };

      const openCount = await queryForStatus('Open');
      const progressCount = await queryForStatus('In Progress');
      const waitingCount = await queryForStatus('Waiting for Customer');
      const resolvedCount = await queryForStatus('Resolved');
      const closedCount = await queryForStatus('Closed');

      // Urgent tickets count
      const urgentQ = `SELECT COUNT(*) as count FROM support_tickets WHERE priority = 'Urgent' AND status != 'Closed' ${restrictedClause}`;
      const [urgentRows] = await db.query(urgentQ, params);

      // Today's tickets count
      const todayQ = `SELECT COUNT(*) as count FROM support_tickets WHERE DATE(created_at) = CURDATE() ${restrictedClause}`;
      const [todayRows] = await db.query(todayQ, params);

      // Resolved today
      const resolvedTodayQ = `SELECT COUNT(*) as count FROM support_tickets WHERE status = 'Resolved' AND DATE(updated_at) = CURDATE() ${restrictedClause}`;
      const [resolvedTodayRows] = await db.query(resolvedTodayQ, params);

      // Recent conversations list
      const recentConversationsQ = `
        SELECT t.*, c.business_name, 
               (SELECT message_text FROM support_messages WHERE ticket_id = t.ticket_id ORDER BY created_at DESC LIMIT 1) as last_message_text,
               (SELECT created_at FROM support_messages WHERE ticket_id = t.ticket_id ORDER BY created_at DESC LIMIT 1) as last_message_time
        FROM support_tickets t
        JOIN customers c ON t.customer_id = c.customer_id
        ${restrictedCats ? 'WHERE t.category IN (?)' : ''}
        ORDER BY last_message_time DESC
        LIMIT 5
      `;
      const [recentConvs] = await db.query(recentConversationsQ, restrictedCats ? [restrictedCats] : []);

      res.json({
        openTickets: openCount,
        inProgress: progressCount,
        waitingForCustomer: waitingCount,
        resolvedToday: resolvedTodayRows[0].count,
        resolvedTotal: resolvedCount,
        closedTickets: closedCount,
        urgentTickets: urgentRows[0].count,
        todayNewTickets: todayRows[0].count,
        recentConversations: recentConvs
      });
    }
  } catch (error) {
    next(error);
  }
};

export const exportTicketsCSV = async (req, res, next) => {
  try {
    let query = `
      SELECT t.ticket_number, c.business_name, t.subject, t.category, t.priority, t.status, t.created_at, t.updated_at, s.staff_name
      FROM support_tickets t
      JOIN customers c ON t.customer_id = c.customer_id
      LEFT JOIN staff s ON t.assigned_staff_id = s.staff_id
    `;
    const params = [];
    const conditions = [];

    const restrictedCats = getRestrictedCategories(req.user.role);
    if (restrictedCats) {
      conditions.push('t.category IN (?)');
      params.push(restrictedCats);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.created_at DESC';

    const [rows] = await db.query(query, params);

    // Generate CSV contents
    const headers = ['Ticket Number', 'Customer', 'Subject', 'Category', 'Priority', 'Status', 'Created Date', 'Last Updated', 'Assigned Staff\n'];
    const csvRows = rows.map(r => 
      `"${r.ticket_number}","${r.business_name}","${r.subject.replace(/"/g, '""')}","${r.category}","${r.priority}","${r.status}","${new Date(r.created_at).toLocaleString()}","${new Date(r.updated_at).toLocaleString()}","${r.staff_name || 'Unassigned'}"`
    );

    const csvContent = headers.join(',') + csvRows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=support_tickets_export.csv');
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};
