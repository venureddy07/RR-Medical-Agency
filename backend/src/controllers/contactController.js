import db from '../config/database.js';
import notificationService from '../services/notificationService.js';
import activityLogService from '../services/activityLogService.js';

// Smart Categorization Helper
const getSmartCategory = (msg) => {
  const text = msg.toLowerCase();
  
  if (text.includes('register') || text.includes('signup') || text.includes('sign up') || text.includes('create account') || text.includes('wholesale account') || text.includes('registration') || text.includes('join') || text.includes('b2b account') || text.includes('credentials') || text.includes('register a business')) {
    return 'Business Registration';
  }
  
  if (text.includes('delivery') || text.includes('arrive') || text.includes('transit') || text.includes('shipment') || text.includes('courier') || text.includes('dispatch') || text.includes('tracking') || text.includes('address') || text.includes('route') || text.includes('driver')) {
    return 'Delivery Support';
  }
  
  if (text.includes('order') || text.includes('placed') || text.includes('purchase') || text.includes('cart') || text.includes('cancel') || text.includes('wholesale order')) {
    return 'Order Support';
  }
  
  if (text.includes('product') || text.includes('medicine') || text.includes('stock') || text.includes('expiry') || text.includes('expiration') || text.includes('drug') || text.includes('batch') || text.includes('tablet') || text.includes('capsule') || text.includes('syrup') || text.includes('inventory')) {
    return 'Product / Medicine Inquiry';
  }
  
  if (text.includes('billing') || text.includes('payment') || text.includes('invoice') || text.includes('charge') || text.includes('price') || text.includes('pricing') || text.includes('gst') || text.includes('tax') || text.includes('gstin') || text.includes('refund') || text.includes('cost') || text.includes('receipt')) {
    return 'Billing & Payment';
  }
  
  if (text.includes('technical') || text.includes('error') || text.includes('bug') || text.includes('issue') || text.includes('crash') || text.includes('login') || text.includes('password') || text.includes('reset') || text.includes('load') || text.includes('page') || text.includes('blank') || text.includes('slow') || text.includes('website') || text.includes('app')) {
    return 'Technical Support';
  }
  
  return 'General Inquiry';
};

const containsWord = (text, word) => {
  const regex = new RegExp(`\\b${word}\\b`, 'i');
  return regex.test(text);
};

// Smart Priority Helper
const getSmartPriority = (msg) => {
  const text = msg.toLowerCase();
  const highKeywords = ['urgent', 'emergency', 'not received', 'expired', 'crash', 'critical', 'error', 'payment failed', 'asap', 'immediate', 'wrong medicine', 'missing'];
  const lowKeywords = ['feedback', 'suggestion', 'thank you', 'hello', 'hi', 'nice', 'good'];

  if (highKeywords.some(kw => text.includes(kw))) {
    return 'HIGH';
  }
  if (lowKeywords.some(kw => containsWord(text, kw))) {
    return 'LOW';
  }
  return 'NORMAL';
};

// Assigned Department Helper
const getAssignedDepartment = (category) => {
  switch (category) {
    case 'Business Registration':
      return 'Admin Department';
    case 'Order Support':
      return 'Order Department';
    case 'Delivery Support':
      return 'Delivery Department';
    case 'Product / Medicine Inquiry':
      return 'Inventory Department';
    case 'Billing & Payment':
      return 'Billing Department';
    case 'Technical Support':
      return 'IT Support';
    default:
      return 'General Support';
  }
};

export const createMessage = async (req, res, next) => {
  try {
    const { name, businessName, phone, email, message } = req.body;

    if (!name || !businessName || !phone || !email || !message) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    const category = getSmartCategory(message);
    const priority = getSmartPriority(message);
    const assignedDepartment = getAssignedDepartment(category);

    const [result] = await db.query(
      `INSERT INTO contact_messages (name, business_name, phone, email, message, category, priority, assigned_department, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'NEW')`,
      [name, businessName, phone, email, message, category, priority, assignedDepartment]
    );

    const messageId = result.insertId;

    // Send notifications to administrative/manager accounts
    const emojiMap = {
      'Business Registration': '🏢',
      'Order Support': '📦',
      'Delivery Support': '🚚',
      'Product / Medicine Inquiry': '💊',
      'Billing & Payment': '💰',
      'Technical Support': '⚙',
      'General Inquiry': '❓'
    };
    const catEmoji = emojiMap[category] || '❓';
    
    const notificationTitle = 'New Contact Message';
    const notificationMessage = `Category:\n${catEmoji} ${category}\n\nPriority:\n${priority}\n\nBusiness:\n${businessName}`;

    await notificationService.createNotification(
      null, // NULL user_id allows it to be seen by all admins/managers
      notificationTitle,
      notificationMessage,
      priority === 'HIGH' ? 'WARNING' : 'INFO'
    );

    res.status(201).json({
      message: 'Your message has been submitted successfully.\nOur team will contact you shortly.',
      messageId
    });
  } catch (error) {
    next(error);
  }
};

export const getAllMessages = async (req, res, next) => {
  try {
    const { search, status, category, priority, startDate, endDate, sort } = req.query;

    let query = 'SELECT * FROM contact_messages WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (name LIKE ? OR business_name LIKE ? OR phone LIKE ? OR email LIKE ? OR category LIKE ? OR CAST(message_id AS CHAR) = ?)';
      const searchWild = `%${search}%`;
      params.push(searchWild, searchWild, searchWild, searchWild, searchWild, search);
    }

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    if (priority) {
      query += ' AND priority = ?';
      params.push(priority);
    }

    if (startDate) {
      query += ' AND created_at >= ?';
      params.push(`${startDate} 00:00:00`);
    }

    if (endDate) {
      query += ' AND created_at <= ?';
      params.push(`${endDate} 23:59:59`);
    }

    if (sort === 'oldest') {
      query += ' ORDER BY created_at ASC';
    } else {
      query += ' ORDER BY created_at DESC';
    }

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getMessageDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query('SELECT * FROM contact_messages WHERE message_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    const message = rows[0];

    // Audit Log: Viewed
    await activityLogService.log(
      req, 
      'Customer', 
      'Viewed', 
      id, 
      `Contact message from business: ${message.business_name} viewed by staff: ${req.user.staff_name}`
    );

    res.json(message);
  } catch (error) {
    next(error);
  }
};

export const updateMessageStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['READ', 'REPLIED'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Status must be READ or REPLIED.' });
    }

    const [rows] = await db.query('SELECT * FROM contact_messages WHERE message_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    const message = rows[0];

    await db.query('UPDATE contact_messages SET status = ? WHERE message_id = ?', [status, id]);

    // Audit Log Action: Marked Read or Replied
    const logAction = status === 'READ' ? 'Marked Read' : 'Replied';
    await activityLogService.log(
      req,
      'Customer',
      logAction,
      id,
      `Contact message from business: ${message.business_name} status updated to ${status} by staff: ${req.user.staff_name}`
    );

    res.json({
      message: `Message status successfully updated to ${status}.`,
      messageId: id,
      status
    });
  } catch (error) {
    next(error);
  }
};

export const changeCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { category } = req.body;

    const allowedCategories = [
      'Business Registration',
      'Order Support',
      'Delivery Support',
      'Product / Medicine Inquiry',
      'Billing & Payment',
      'Technical Support',
      'General Inquiry'
    ];

    if (!allowedCategories.includes(category)) {
      return res.status(400).json({ message: 'Invalid category choice.' });
    }

    const [rows] = await db.query('SELECT * FROM contact_messages WHERE message_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    const message = rows[0];
    const assignedDepartment = getAssignedDepartment(category);

    await db.query(
      'UPDATE contact_messages SET category = ?, assigned_department = ? WHERE message_id = ?',
      [category, assignedDepartment, id]
    );

    // Audit Log: Changed Category
    await activityLogService.log(
      req,
      'Customer',
      'Changed Category',
      id,
      `Category for message from business: ${message.business_name} updated to ${category} by staff: ${req.user.staff_name}`
    );

    res.json({
      message: `Category updated to ${category}.`,
      messageId: id,
      category,
      assignedDepartment
    });
  } catch (error) {
    next(error);
  }
};

export const changePriority = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { priority } = req.body;

    if (!['HIGH', 'NORMAL', 'LOW'].includes(priority)) {
      return res.status(400).json({ message: 'Invalid priority choice.' });
    }

    const [rows] = await db.query('SELECT * FROM contact_messages WHERE message_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    const message = rows[0];

    await db.query('UPDATE contact_messages SET priority = ? WHERE message_id = ?', [priority, id]);

    // Audit Log: Changed Priority
    await activityLogService.log(
      req,
      'Customer',
      'Changed Priority',
      id,
      `Priority for message from business: ${message.business_name} updated to ${priority} by staff: ${req.user.staff_name}`
    );

    res.json({
      message: `Priority updated to ${priority}.`,
      messageId: id,
      priority
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMessage = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query('SELECT * FROM contact_messages WHERE message_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Contact message not found.' });
    }

    const message = rows[0];

    await db.query('DELETE FROM contact_messages WHERE message_id = ?', [id]);

    // Audit Log: Deleted
    await activityLogService.log(
      req,
      'Customer',
      'Deleted',
      id,
      `Contact message from business: ${message.business_name} deleted by staff: ${req.user.staff_name}`
    );

    res.json({ message: 'Message deleted successfully.' });
  } catch (error) {
    next(error);
  }
};
