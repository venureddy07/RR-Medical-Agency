import db from '../config/database.js';
import Sorting from '../dsa/Sorting.js';

export const getSalesReport = async (req, res, next) => {
  try {
    const { startDate, endDate, customer, orderId, status, search } = req.query;
    let query = `
      SELECT o.*,
             c.business_name, c.business_type
      FROM orders o
      JOIN customers c ON o.customer_id = c.customer_id
      WHERE 1=1
    `;
    const params = [];

    const isFullAdmin = req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.admin_authority === 1;
    if (req.user.role === 'DELIVERY_MANAGER' && !isFullAdmin) {
      query += ' AND o.order_id IN (SELECT order_id FROM deliveries WHERE assigned_staff_id = ?)';
      params.push(req.user.staff_id);
    }

    // Filter by status if provided; otherwise, show all status values (completed usually means DELIVERED, but can be filtered)
    if (status) {
      query += ' AND o.status = ?';
      params.push(status);
    }

    if (startDate) {
      query += ' AND o.order_date >= ?';
      params.push(`${startDate} 00:00:00`);
    }
    if (endDate) {
      query += ' AND o.order_date <= ?';
      params.push(`${endDate} 23:59:59`);
    }
    if (customer) {
      query += ' AND (c.business_name LIKE ? OR c.customer_id = ?)';
      params.push(`%${customer}%`, customer);
    }
    if (orderId) {
      query += ' AND o.order_id = ?';
      params.push(orderId);
    }
    if (search) {
      const cleanSearch = search.replace(/^(INV-ORD-|INV-|Invoice_ORD|Invoice_|ORD)/i, '');
      query += ' AND (c.business_name LIKE ? OR o.order_id = ? OR o.order_id LIKE ?)';
      params.push(`%${search}%`, cleanSearch, `%${cleanSearch}%`);
    }

    const [orders] = await db.query(query, params);

    // Calculate aggregated parameters based on the query results
    const totalSales = orders.reduce((sum, o) => sum + parseFloat(o.total_amount), 0);
    const totalOrders = orders.length;
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    // Sort by total amount in descending order using custom Merge Sort
    const sortedOrders = Sorting.mergeSort(orders, 'total_amount', 'desc');

    res.json({
      summary: {
        totalSales: parseFloat(totalSales.toFixed(2)),
        totalOrders,
        avgOrderValue: parseFloat(avgOrderValue.toFixed(2))
      },
      orders: sortedOrders
    });
  } catch (error) {
    next(error);
  }
};

export const getTopSellingMedicines = async (req, res, next) => {
  try {
    // Fetch aggregated sales per medicine from database
    const [rows] = await db.query(
      `SELECT m.medicine_id, m.medicine_name, m.brand_name, m.manufacturer, m.category, m.wholesale_price,
              COALESCE(SUM(oi.quantity), 0) as total_quantity_sold,
              COALESCE(SUM(oi.subtotal), 0) as total_revenue
       FROM medicines m
       JOIN order_items oi ON m.medicine_id = oi.medicine_id
       JOIN orders o ON oi.order_id = o.order_id
       WHERE o.status = 'DELIVERED'
       GROUP BY m.medicine_id`
    );

    // Apply manual Merge Sort to sort medicines by total_revenue in descending order
    // Ensure total_revenue values are treated as numbers
    const processedRows = rows.map(r => ({
      ...r,
      total_quantity_sold: parseInt(r.total_quantity_sold),
      total_revenue: parseFloat(parseFloat(r.total_revenue).toFixed(2))
    }));

    const sortedMedicines = Sorting.mergeSort(processedRows, 'total_revenue', 'desc');

    // Return Top 10 items
    res.json(sortedMedicines.slice(0, 10));
  } catch (error) {
    next(error);
  }
};

export const getCustomerPurchaseReport = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT c.customer_id, c.business_name, c.business_type, c.city, c.customer_type,
              COUNT(o.order_id) as order_count,
              COALESCE(SUM(CASE WHEN o.status = 'DELIVERED' THEN o.total_amount ELSE 0 END), 0) as total_purchase,
              COALESCE(SUM(CASE WHEN o.status = 'DELIVERED' THEN o.discount_amount ELSE 0 END), 0) as total_discount
       FROM customers c
       LEFT JOIN orders o ON c.customer_id = o.customer_id
       GROUP BY c.customer_id`
    );

    const processedRows = rows.map(r => ({
      ...r,
      order_count: parseInt(r.order_count),
      total_purchase: parseFloat(parseFloat(r.total_purchase).toFixed(2)),
      total_discount: parseFloat(parseFloat(r.total_discount).toFixed(2))
    }));

    // Apply manual Merge Sort by total purchase value descending
    const sortedCustomers = Sorting.mergeSort(processedRows, 'total_purchase', 'desc');

    res.json(sortedCustomers);
  } catch (error) {
    next(error);
  }
};

export const getDiscountReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    // 1. Fetch total discount statistics
    let statsQuery = `
      SELECT 
        COUNT(CASE WHEN discount_amount > 0 THEN 1 END) as discounted_orders_count,
        COALESCE(SUM(discount_amount), 0) as total_discounts_given,
        COALESCE(SUM(total_amount), 0) as total_revenue_post_discount
      FROM orders
      WHERE status = 'DELIVERED'
    `;
    const statsParams = [];
    if (startDate) {
      statsQuery += ' AND order_date >= ?';
      statsParams.push(startDate);
    }
    if (endDate) {
      statsQuery += ' AND order_date <= ?';
      statsParams.push(endDate);
    }
    
    const [statsRows] = await db.query(statsQuery, statsParams);
    const stats = statsRows[0];

    // 2. Fetch all discounted orders
    let ordersQuery = `
      SELECT o.order_id, o.order_date, o.subtotal, o.discount_percentage, o.discount_amount, o.total_amount, o.discount_type,
             c.business_name, c.customer_type
      FROM orders o
      JOIN customers c ON o.customer_id = c.customer_id
      WHERE o.discount_amount > 0 AND o.status = 'DELIVERED'
    `;
    const ordersParams = [];
    if (startDate) {
      ordersQuery += ' AND o.order_date >= ?';
      ordersParams.push(startDate);
    }
    if (endDate) {
      ordersQuery += ' AND o.order_date <= ?';
      ordersParams.push(endDate);
    }
    const [ordersRows] = await db.query(ordersQuery, ordersParams);

    // 3. Fetch top discounted customers (aggregated)
    let customersQuery = `
      SELECT c.customer_id, c.business_name, c.customer_type,
             COUNT(o.order_id) as total_orders,
             COALESCE(SUM(o.discount_amount), 0) as total_discounts_received
      FROM customers c
      JOIN orders o ON c.customer_id = o.customer_id
      WHERE o.discount_amount > 0 AND o.status = 'DELIVERED'
    `;
    const customersParams = [];
    if (startDate) {
      customersQuery += ' AND o.order_date >= ?';
      customersParams.push(startDate);
    }
    if (endDate) {
      customersQuery += ' AND o.order_date <= ?';
      customersParams.push(endDate);
    }
    customersQuery += ' GROUP BY c.customer_id';
    
    const [customersRows] = await db.query(customersQuery, customersParams);

    // Process and sort top discounted customers using our Merge Sort
    const processedCustomers = customersRows.map(c => ({
      ...c,
      total_orders: parseInt(c.total_orders),
      total_discounts_received: parseFloat(parseFloat(c.total_discounts_received).toFixed(2))
    }));

    const sortedCustomers = Sorting.mergeSort(processedCustomers, 'total_discounts_received', 'desc');

    res.json({
      summary: {
        discountedOrdersCount: parseInt(stats.discounted_orders_count || 0),
        totalDiscountsGiven: parseFloat(parseFloat(stats.total_discounts_given).toFixed(2)),
        totalRevenuePostDiscount: parseFloat(parseFloat(stats.total_revenue_post_discount).toFixed(2))
      },
      discountedOrders: ordersRows.map(o => ({
        ...o,
        subtotal: parseFloat(o.subtotal),
        discount_percentage: parseFloat(o.discount_percentage),
        discount_amount: parseFloat(o.discount_amount),
        total_amount: parseFloat(o.total_amount)
      })),
      topDiscountedCustomers: sortedCustomers
    });
  } catch (error) {
    next(error);
  }
};
