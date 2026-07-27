import db from '../config/database.js';

export const getActivityLogs = async (req, res, next) => {
  try {
    // Only SUPER_ADMIN, ADMIN, and delegated admins are allowed to access activity logs
    const canReceiveDelegation = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(req.user.role);
    const isDelegatedAdmin = req.user.admin_authority === 1 && canReceiveDelegation;
    if (req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'ADMIN' && !isDelegatedAdmin) {
      return res.status(403).json({ message: 'Forbidden. Access restricted to Admin only.' });
    }

    const { startDate, endDate, module, role, user, action, search, sortBy } = req.query;

    let query = 'SELECT * FROM activity_logs WHERE 1=1';
    const params = [];

    if (startDate) {
      query += ' AND created_at >= ?';
      params.push(`${startDate} 00:00:00`);
    }
    if (endDate) {
      query += ' AND created_at <= ?';
      params.push(`${endDate} 23:59:59`);
    }
    if (module) {
      query += ' AND module = ?';
      params.push(module);
    }
    if (role) {
      query += ' AND role = ?';
      params.push(role);
    }
    if (user) {
      query += ' AND (user_name LIKE ? OR user_id = ?)';
      params.push(`%${user}%`);
      params.push(isNaN(parseInt(user)) ? -1 : parseInt(user));
    }
    if (action) {
      query += ' AND action = ?';
      params.push(action);
    }
    if (search) {
      query += ' AND (description LIKE ? OR user_name LIKE ?)';
      params.push(`%${search}%`);
      params.push(`%${search}%`);
    }

    if (sortBy === 'oldest') {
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

export default { getActivityLogs };
