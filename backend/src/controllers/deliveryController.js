import db from '../config/database.js';
import deliveryRouteService from '../services/deliveryRouteService.js';
import notificationService from '../services/notificationService.js';
import activityLogService from '../services/activityLogService.js';

export const getDeliveryList = async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = `
      SELECT d.*, o.order_date, o.total_amount, c.business_name, c.phone, c.contact_person,
             s.staff_name as delivery_staff_name
      FROM deliveries d
      JOIN orders o ON d.order_id = o.order_id
      JOIN customers c ON o.customer_id = c.customer_id
      LEFT JOIN staff s ON d.assigned_staff_id = s.staff_id
      WHERE 1=1
    `;
    const params = [];

    const isFullAdmin = req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.admin_authority === 1;
    if (req.user.role === 'DELIVERY_MANAGER' && !isFullAdmin) {
      query += ' AND d.assigned_staff_id = ?';
      params.push(req.user.staff_id);
    }

    if (status) {
      query += ' AND d.delivery_status = ?';
      params.push(status);
    }

    query += ' ORDER BY d.created_at DESC';

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    next(error);
  }
};

export const getRouteSolver = async (req, res, next) => {
  try {
    const { destination } = req.query; // Destination node name
    if (!destination) {
      return res.status(400).json({ message: 'Destination node name is required.' });
    }

    const routeInfo = await deliveryRouteService.getShortestRoute('RR MEDICAL AGENCY', destination);
    res.json(routeInfo);
  } catch (error) {
    next(error);
  }
};

export const getNodesAndEdges = async (req, res, next) => {
  try {
    const [nodes] = await db.query('SELECT * FROM delivery_nodes');
    const [edges] = await db.query(
      `SELECT e.edge_id, n1.node_name as source, n2.node_name as destination, e.distance_km 
       FROM delivery_edges e
       JOIN delivery_nodes n1 ON e.source_node_id = n1.node_id
       JOIN delivery_nodes n2 ON e.destination_node_id = n2.node_id`
    );
    res.json({ nodes, edges });
  } catch (error) {
    next(error);
  }
};

export const assignDelivery = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params; // Delivery ID
    const { staffId, deliveryNotes, priority } = req.body;

    // Fetch delivery details
    const [delivery] = await connection.query(
      'SELECT order_id, assigned_staff_id, delivery_status FROM deliveries WHERE delivery_id = ? FOR UPDATE',
      [id]
    );

    if (delivery.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Delivery record not found.' });
    }

    // Check if Order Manager is trying to re-assign an already assigned delivery
    if (delivery[0].assigned_staff_id !== null && req.user.role === 'ORDER_MANAGER') {
      await connection.rollback();
      return res.status(400).json({ message: 'Forbidden: Delivery is already assigned and cannot be modified.' });
    }

    // Verify staff exists, is active, and is a DELIVERY_MANAGER
    const [staff] = await connection.query(
      'SELECT staff_id, user_id, staff_name FROM staff WHERE staff_id = ? AND status = "ACTIVE" AND staff_role = "DELIVERY_MANAGER"',
      [staffId]
    );

    if (staff.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Active Delivery Manager not found.' });
    }

    // Update delivery entry
    await connection.query(
      'UPDATE deliveries SET assigned_staff_id = ?, delivery_status = "ASSIGNED", delivery_notes = ?, priority = ? WHERE delivery_id = ?',
      [staffId, deliveryNotes || null, priority || 'NORMAL', id]
    );

    // Notify the assigned Delivery Manager
    if (staff[0].user_id) {
      await notificationService.createNotification(
        staff[0].user_id,
        'New Delivery Assigned',
        `You have been assigned to deliver Order #${delivery[0].order_id}.`,
        'INFO'
      );
    }

    await activityLogService.log(
      req,
      'Delivery',
      'Update',
      id,
      `Assigned delivery route for Order #${delivery[0].order_id} to staff: ${staff[0].staff_name} (ID ${staffId})`
    );

    await connection.commit();
    res.json({ message: `Delivery successfully assigned to ${staff[0].staff_name}.` });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

export const updateDeliveryStatus = async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { id } = req.params; // Delivery ID
    const { status } = req.body; // 'DISPATCHED' | 'IN TRANSIT' | 'DELIVERED'

    const performUser = req.user.email || 'DELIVERY_MANAGER';

    // Fetch delivery and order details
    const [deliveries] = await connection.query(
      'SELECT d.order_id, d.delivery_status, o.customer_id FROM deliveries d JOIN orders o ON d.order_id = o.order_id WHERE d.delivery_id = ? FOR UPDATE',
      [id]
    );

    if (deliveries.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Delivery record not found.' });
    }

    const delivery = deliveries[0];
    const orderId = delivery.order_id;

    // Mirror updates in both deliveries and orders tables
    let orderStatus = 'PACKED';
    let updateFields = 'delivery_status = ?';
    let params = [status, id];

    if (status === 'DISPATCHED') {
      orderStatus = 'DISPATCHED';
      updateFields = 'delivery_status = ?, dispatch_date = CURRENT_TIMESTAMP';
    } else if (status === 'IN TRANSIT') {
      orderStatus = 'DISPATCHED'; // Map to orders DISPATCHED
      updateFields = 'delivery_status = ?';
    } else if (status === 'DELIVERED') {
      orderStatus = 'DELIVERED';
      updateFields = 'delivery_status = ?, delivery_date = CURRENT_TIMESTAMP';
    }

    // Update delivery record
    await connection.query(
      `UPDATE deliveries SET ${updateFields} WHERE delivery_id = ?`,
      params
    );

    // Update order status in orders table
    await connection.query(
      'UPDATE orders SET status = ? WHERE order_id = ?',
      [orderStatus, orderId]
    );

    // Write to order status timeline history
    await connection.query(
      `INSERT INTO order_status_history (order_id, status, notes, changed_by) 
       VALUES (?, ?, ?, ?)`,
      [orderId, orderStatus, `Delivery status changed to: ${status}.`, performUser]
    );

    // Notify customer
    const [custRows] = await connection.query('SELECT user_id FROM customers WHERE customer_id = ?', [delivery.customer_id]);
    if (custRows.length > 0) {
      await notificationService.createNotification(
        custRows[0].user_id,
        `Order Delivery: ${status}`,
        `Your order delivery progress status is updated to ${status}.`,
        'SUCCESS'
      );
    }

    let logAction = 'Update';
    if (status === 'DISPATCHED') logAction = 'Dispatch Order';
    else if (status === 'DELIVERED') logAction = 'Deliver Order';

    await activityLogService.log(
      req,
      'Delivery',
      logAction,
      orderId,
      `Delivery status updated to ${status} for Order #${orderId}`
    );

    await connection.commit();
    res.json({ message: `Delivery status updated to ${status} successfully.` });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};
