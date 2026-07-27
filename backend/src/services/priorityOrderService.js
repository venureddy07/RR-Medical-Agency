import PriorityQueue from '../dsa/PriorityQueue.js';
import db from '../config/database.js';

export const priorityOrderService = {
  /**
   * Fetches all pending orders (New status), enqueues them into the Priority Queue,
   * and extracts them in priority order.
   * 
   * Priorities:
   * 3 = VERIFIED CRITICAL HOSPITAL ORDER
   * 2 = VERIFIED HOSPITAL PRIORITY ORDER
   * 1 = NORMAL SHOP / PHARMACY ORDER
   * 
   * Time Complexity:
   * - Enqueueing N items: O(N log N)
   * - Dequeueing N items: O(N log N)
   */
  async getPriorityOrderQueue() {
    // Fetch all active orders from DB (NEW, ACCEPTED, PROCESSING, PACKED, DISPATCHED)
    const [orders] = await db.query(
      `SELECT o.order_id, o.order_date, o.total_amount, o.priority, o.status, 
              c.business_name, c.business_type 
       FROM orders o
       JOIN customers c ON o.customer_id = c.customer_id
       WHERE o.status IN ('NEW', 'ACCEPTED', 'PROCESSING', 'PACKED', 'DISPATCHED')`
    );

    const pq = new PriorityQueue();

    // Enqueue each order
    for (let order of orders) {
      pq.enqueue(order);
    }

    // Extract all orders in sorted priority order
    const sequencedOrders = [];
    const queueSize = pq.size();

    while (!pq.isEmpty()) {
      sequencedOrders.push(pq.dequeue());
    }

    return {
      size: queueSize,
      orders: sequencedOrders
    };
  }
};

export default priorityOrderService;
