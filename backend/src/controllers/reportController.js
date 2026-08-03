import db from '../config/database.js';
import Sorting from '../dsa/Sorting.js';

export const getSalesReport = async (req, res, next) => {
  try {
    const { startDate, endDate, customer, orderId, status, search } = req.query;
    let query = `
      SELECT i.invoice_id,
             i.invoice_number,
             i.order_id,
             i.customer_id,
             i.invoice_date,
             i.invoice_date as order_date,
             i.due_date,
             i.total_amount,
             i.paid_amount,
             i.balance_amount,
             i.outstanding_amount,
             i.status,
             i.credit_period,
             o.status as order_status,
             c.business_name, c.business_type
      FROM invoices i
      JOIN orders o ON i.order_id = o.order_id
      JOIN customers c ON i.customer_id = c.customer_id
      WHERE 1=1
    `;
    const params = [];

    const isFullAdmin = req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN' || req.user.admin_authority === 1;
    if (req.user.role === 'DELIVERY_MANAGER' && !isFullAdmin) {
      query += ' AND o.order_id IN (SELECT order_id FROM deliveries WHERE assigned_staff_id = ?)';
      params.push(req.user.staff_id);
    }

    // Filter by status if provided; otherwise, show all status values
    if (status) {
      if (status === 'APPROVED') {
        query += ' AND (o.status = "ACCEPTED" OR o.status = "APPROVED")';
      } else {
        query += ' AND o.status = ?';
        params.push(status);
      }
    }

    if (startDate) {
      query += ' AND i.invoice_date >= ?';
      params.push(`${startDate} 00:00:00`);
    }
    if (endDate) {
      query += ' AND i.invoice_date <= ?';
      params.push(`${endDate} 23:59:59`);
    }
    if (customer) {
      query += ' AND (c.business_name LIKE ? OR c.customer_id = ?)';
      params.push(`%${customer}%`, customer);
    }
    if (orderId) {
      query += ' AND i.order_id = ?';
      params.push(orderId);
    }
    if (search) {
      const cleanSearch = search.replace(/^(INV-ORD-|INV-|Invoice_ORD|Invoice_|ORD)/i, '');
      query += ' AND (c.business_name LIKE ? OR i.order_id = ? OR i.order_id LIKE ? OR i.invoice_number LIKE ?)';
      params.push(`%${search}%`, cleanSearch, `%${cleanSearch}%`, `%${search}%`);
    }

    query += ' ORDER BY i.order_id DESC';
    const [invoices] = await db.query(query, params);

    // Calculate aggregated parameters based on the query results
    const totalSales = invoices.reduce((sum, inv) => sum + parseFloat(inv.total_amount), 0);
    const totalOrders = invoices.length;
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

    // Sort by order_id in descending order using custom Merge Sort
    const sortedInvoices = Sorting.mergeSort(invoices, 'order_id', 'desc');

    res.json({
      summary: {
        totalSales: parseFloat(totalSales.toFixed(2)),
        totalOrders,
        avgOrderValue: parseFloat(avgOrderValue.toFixed(2))
      },
      orders: sortedInvoices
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

export const getDashboardAnalytics = async (req, res, next) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    const currentMonthStart = new Date();
    currentMonthStart.setDate(1);
    const monthStartStr = currentMonthStart.toISOString().split('T')[0];

    // 1. Sales & Profit metrics
    const [salesStats] = await db.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN DATE(order_date) = ? THEN total_amount ELSE 0 END), 0) as todaySales,
        COALESCE(SUM(CASE WHEN DATE(order_date) = ? THEN gross_profit ELSE 0 END), 0) as todayProfit,
        COALESCE(SUM(CASE WHEN DATE(order_date) >= ? THEN total_amount ELSE 0 END), 0) as monthlySales,
        COALESCE(SUM(CASE WHEN DATE(order_date) >= ? THEN gross_profit ELSE 0 END), 0) as monthlyProfit
      FROM orders
      WHERE status NOT IN ('REJECTED', 'CANCELLED')
    `, [todayStr, todayStr, monthStartStr, monthStartStr]);

    // 2. Invoice payments metrics
    const [invoiceStats] = await db.query(`
      SELECT 
        COALESCE(SUM(balance_amount), 0) as outstandingAmount,
        COALESCE(SUM(CASE WHEN status = 'Overdue' THEN balance_amount ELSE 0 END), 0) as overdueAmount,
        COALESCE(SUM(CASE WHEN DATE(due_date) = ? THEN balance_amount ELSE 0 END), 0) as dueTodayAmount,
        COALESCE(SUM(CASE WHEN DATE(due_date) = ? THEN 1 ELSE 0 END), 0) as dueTodayCount,
        COALESCE(SUM(CASE WHEN due_date > CURRENT_TIMESTAMP AND due_date <= DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 7 DAY) THEN balance_amount ELSE 0 END), 0) as upcomingDueAmount,
        COALESCE(SUM(paid_amount), 0) as totalPaidCollected
      FROM invoices
      WHERE status != 'Cancelled'
    `, [todayStr, todayStr]);

    // 3. Customer available credit limit summation
    const [customerCreditStats] = await db.query(`
      SELECT 
        COALESCE(SUM(credit_limit), 0) as totalCreditLimit,
        COALESCE(SUM(credit_limit - (
          SELECT COALESCE(SUM(balance_amount), 0) 
          FROM invoices 
          WHERE customer_id = c.customer_id AND status NOT IN ('Paid', 'Cancelled')
        )), 0) as availableCredit
      FROM customers c
      WHERE status = 'ACTIVE'
    `);

    // 4. Inventory value & Expected profits
    const [inventoryStats] = await db.query(`
      SELECT 
        COALESCE(SUM(total_stock * purchase_price_strip), 0) as purchaseValue,
        COALESCE(SUM(total_stock * selling_price_strip), 0) as sellingValue,
        COALESCE(SUM(total_stock * profit_per_strip), 0) as expectedProfit
      FROM medicines
      WHERE status != 'INACTIVE'
    `);

    // 5. Expired and Near Expiry stock values
    const [expiryStats] = await db.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN expiry_date < CURRENT_DATE THEN quantity * purchase_price ELSE 0 END), 0) as expiredStockValue,
        COALESCE(SUM(CASE WHEN expiry_date >= CURRENT_DATE AND expiry_date <= DATE_ADD(CURRENT_DATE, INTERVAL 30 DAY) THEN quantity * purchase_price ELSE 0 END), 0) as nearExpiryStockValue
      FROM batches
      WHERE status = 'ACTIVE'
    `);

    // 6. Longest overdue details
    const [longestOverdue] = await db.query(`
      SELECT 
        i.invoice_number, 
        i.due_date, 
        c.business_name,
        DATEDIFF(CURRENT_TIMESTAMP, i.due_date) as daysOverdue
      FROM invoices i
      JOIN customers c ON i.customer_id = c.customer_id
      WHERE i.status = 'Overdue' AND i.balance_amount > 0
      ORDER BY i.due_date ASC
      LIMIT 1
    `);

    // 7. Average Collection Period and Collection Rate
    const [collectionStats] = await db.query(`
      SELECT 
        COALESCE(AVG(DATEDIFF(p.payment_date, i.invoice_date)), 0) as avgCollectionDays
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.invoice_id
      WHERE p.status = 'Approved'
    `);

    const outstanding = parseFloat(invoiceStats[0].outstandingAmount) || 0;
    const paidCollected = parseFloat(invoiceStats[0].totalPaidCollected) || 0;
    const collectionEfficiency = (paidCollected + outstanding) > 0 
      ? (paidCollected / (paidCollected + outstanding)) * 100 
      : 0;

    // 8. Top Selling Medicines (Quantity * Wholesale price)
    const [topSellingMeds] = await db.query(`
      SELECT 
        m.medicine_name,
        COALESCE(SUM(oi.subtotal), 0) as totalRevenue,
        COALESCE(SUM(oi.gross_profit), 0) as totalProfit
      FROM order_items oi
      JOIN medicines m ON oi.medicine_id = m.medicine_id
      JOIN orders o ON oi.order_id = o.order_id
      WHERE o.status NOT IN ('REJECTED', 'CANCELLED')
      GROUP BY oi.medicine_id
      ORDER BY totalRevenue DESC
      LIMIT 5
    `);

    // 9. Top Profitable Medicines (Highest gross profit)
    const [topProfitableMeds] = await db.query(`
      SELECT 
        m.medicine_name,
        COALESCE(SUM(oi.gross_profit), 0) as totalProfit,
        COALESCE(SUM(oi.subtotal), 0) as totalRevenue
      FROM order_items oi
      JOIN medicines m ON oi.medicine_id = m.medicine_id
      JOIN orders o ON oi.order_id = o.order_id
      WHERE o.status NOT IN ('REJECTED', 'CANCELLED')
      GROUP BY oi.medicine_id
      ORDER BY totalProfit DESC
      LIMIT 5
    `);

    // 10. Top Customers (By revenue)
    const [topCustomers] = await db.query(`
      SELECT 
        c.business_name,
        COALESCE(SUM(o.total_amount), 0) as totalPurchased
      FROM orders o
      JOIN customers c ON o.customer_id = c.customer_id
      WHERE o.status NOT IN ('REJECTED', 'CANCELLED')
      GROUP BY o.customer_id
      ORDER BY totalPurchased DESC
      LIMIT 5
    `);

    // 11. Daily Sales & Profit Trend (Last 15 days)
    const [dailyTrend] = await db.query(`
      SELECT 
        DATE_FORMAT(order_date, '%Y-%m-%d') as dateStr,
        SUM(total_amount) as sales,
        SUM(gross_profit) as profit
      FROM orders
      WHERE status NOT IN ('REJECTED', 'CANCELLED')
        AND order_date >= DATE_SUB(CURRENT_DATE, INTERVAL 15 DAY)
      GROUP BY DATE(order_date)
      ORDER BY dateStr ASC
    `);

    // 12. Monthly Sales & Profit Trend (Current year)
    const [monthlyTrend] = await db.query(`
      SELECT 
        DATE_FORMAT(order_date, '%b') as monthStr,
        DATE_FORMAT(order_date, '%m') as monthNum,
        SUM(total_amount) as sales,
        SUM(gross_profit) as profit
      FROM orders
      WHERE status NOT IN ('REJECTED', 'CANCELLED')
        AND order_date >= DATE_FORMAT(CURRENT_DATE, '%Y-01-01')
      GROUP BY DATE_FORMAT(order_date, '%Y-%m')
      ORDER BY monthNum ASC
    `);

    res.json({
      cards: {
        todaySales: parseFloat(parseFloat(salesStats[0].todaySales).toFixed(2)),
        todayProfit: parseFloat(parseFloat(salesStats[0].todayProfit).toFixed(2)),
        monthlySales: parseFloat(parseFloat(salesStats[0].monthlySales).toFixed(2)),
        monthlyProfit: parseFloat(parseFloat(salesStats[0].monthlyProfit).toFixed(2)),
        outstandingPayments: parseFloat(parseFloat(invoiceStats[0].outstandingAmount).toFixed(2)),
        overdueAmount: parseFloat(parseFloat(invoiceStats[0].overdueAmount).toFixed(2)),
        upcomingDueAmount: parseFloat(parseFloat(invoiceStats[0].upcomingDueAmount).toFixed(2)),
        invoicesDueTodayCount: parseInt(invoiceStats[0].dueTodayCount || 0),
        invoicesDueTodayAmount: parseFloat(parseFloat(invoiceStats[0].dueTodayAmount).toFixed(2)),
        availableCredit: parseFloat(parseFloat(customerCreditStats[0].availableCredit).toFixed(2)),
        inventoryValuePurchase: parseFloat(parseFloat(inventoryStats[0].purchaseValue).toFixed(2)),
        inventoryValueSelling: parseFloat(parseFloat(inventoryStats[0].sellingValue).toFixed(2)),
        expectedProfitCurrentStock: parseFloat(parseFloat(inventoryStats[0].expectedProfit).toFixed(2)),
        topSellingMedicine: topSellingMeds.length > 0 ? topSellingMeds[0].medicine_name : 'N/A',
        topProfitableMedicine: topProfitableMeds.length > 0 ? topProfitableMeds[0].medicine_name : 'N/A'
      },
      paymentAnalytics: {
        longestOverdueInvoice: longestOverdue.length > 0 ? longestOverdue[0].invoice_number : 'N/A',
        longestOverdueCustomer: longestOverdue.length > 0 ? longestOverdue[0].business_name : 'N/A',
        longestOverdueDays: longestOverdue.length > 0 ? longestOverdue[0].daysOverdue : 0,
        averageCollectionPeriodDays: parseFloat(parseFloat(collectionStats[0].avgCollectionDays).toFixed(1)),
        collectionEfficiencyPercentage: parseFloat(collectionEfficiency.toFixed(1))
      },
      inventoryValuation: {
        purchaseValue: parseFloat(parseFloat(inventoryStats[0].purchaseValue).toFixed(2)),
        sellingValue: parseFloat(parseFloat(inventoryStats[0].sellingValue).toFixed(2)),
        expectedProfit: parseFloat(parseFloat(inventoryStats[0].expectedProfit).toFixed(2)),
        expiredStockValue: parseFloat(parseFloat(expiryStats[0].expiredStockValue).toFixed(2)),
        nearExpiryStockValue: parseFloat(parseFloat(expiryStats[0].nearExpiryStockValue).toFixed(2))
      },
      topSellingMedicines: topSellingMeds.map(m => ({
        name: m.medicine_name,
        Sales: parseFloat(parseFloat(m.totalRevenue).toFixed(2)),
        Profit: parseFloat(parseFloat(m.totalProfit).toFixed(2))
      })),
      topCustomers: topCustomers.map(c => ({
        name: c.business_name,
        Sales: parseFloat(parseFloat(c.totalPurchased).toFixed(2))
      })),
      dailyTrend: dailyTrend.map(d => ({
        name: d.dateStr,
        Sales: parseFloat(parseFloat(d.sales).toFixed(2)),
        Profit: parseFloat(parseFloat(d.profit).toFixed(2))
      })),
      monthlyTrend: monthlyTrend.map(m => ({
        name: m.monthStr,
        Sales: parseFloat(parseFloat(m.sales).toFixed(2)),
        Profit: parseFloat(parseFloat(m.profit).toFixed(2))
      }))
    });
  } catch (error) {
    next(error);
  }
};
