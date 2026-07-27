import Queue from '../dsa/Queue.js';
import db from '../config/database.js';

export const orderQueueService = {
  /**
   * Fetches pending orders from the database, enqueues them into a manual FIFO queue,
   * and returns the sequenced list.
   * 
   * Time Complexity:
   * - O(N) to fetch and enqueue, where N is the number of pending normal orders.
   * - O(1) per enqueue/dequeue.
   */
  async getNormalOrderQueue() {
    // Fetch active normal priority (1) orders from DB (NEW, ACCEPTED, PROCESSING, PACKED, DISPATCHED)
    const [orders] = await db.query(
      `SELECT o.order_id, o.order_date, o.total_amount, o.priority, o.status, 
              c.business_name, c.business_type 
       FROM orders o
       JOIN customers c ON o.customer_id = c.customer_id
       WHERE o.status IN ('NEW', 'ACCEPTED', 'PROCESSING', 'PACKED', 'DISPATCHED') AND o.priority = 1
       ORDER BY o.order_date ASC`
    );

    const fifoQueue = new Queue();

    // Enqueue each order into the manual FIFO queue
    for (let order of orders) {
      fifoQueue.enqueue(order);
    }

    // Dequeue everything to demonstrate FIFO sequencing
    const sequencedOrders = [];
    const queueSize = fifoQueue.size();
    
    while (!fifoQueue.isEmpty()) {
      sequencedOrders.push(fifoQueue.dequeue());
    }

    return {
      size: queueSize,
      orders: sequencedOrders
    };
  }
};

export default orderQueueService;
