import MinHeap from '../dsa/MinHeap.js';

/**
 * FEFO (First Expiry, First Out) Inventory Allocation Service.
 * Allocates stock for an order item using the earliest expiring batches first.
 * Ensures transactions are atomic by accepting a database connection from a transaction pool.
 * 
 * Time Complexity:
 * - Loading batches: O(B) where B is the number of batches for the medicine.
 * - Inserting into Heap: O(B log B).
 * - Allocation (ExtractMin): O(K log B) where K is the number of batches required to fulfill the quantity.
 * Overall complexity: O((B + K) log B) which is extremely efficient.
 */
export const fefoService = {
  /**
   * Allocates stock for an order item under FEFO.
   * Runs within a database transaction.
   * 
   * @param {object} connection - MySQL Transaction Connection
   * @param {number} orderId - Reference Order ID
   * @param {number} orderItemId - Reference Order Item ID
   * @param {number} medicineId - Medicine ID
   * @param {number} requestedQty - Quantity to allocate
   * @param {string} performedBy - Username/Staff who triggered the process
   * @returns {Promise<Array>} List of allocations { batch_number, allocated_quantity, expiry_date }
   */
  async allocateStock(connection, orderId, orderItemId, medicineId, requestedQty, performedBy = 'SYSTEM') {
    // 1. Fetch medicine details (including MOQ and status parameters)
    const [medRows] = await connection.query(
      'SELECT medicine_name, minimum_stock_level, wholesale_price FROM medicines WHERE medicine_id = ? FOR UPDATE',
      [medicineId]
    );
    if (medRows.length === 0) {
      throw new Error(`Medicine ID ${medicineId} not found.`);
    }
    const medicine = medRows[0];

    // 2. Fetch all valid, unexpired batches for this medicine
    // Ignore expired status or batches where expiry_date is in the past
    const today = new Date().toISOString().slice(0, 10);
    const [batchRows] = await connection.query(
      `SELECT batch_id, batch_number, quantity, expiry_date, purchase_price 
       FROM batches 
       WHERE medicine_id = ? AND status = 'ACTIVE' AND expiry_date > ? AND quantity > 0
       FOR UPDATE`,
      [medicineId, today]
    );

    // 3. Verify total available stock first
    const totalAvailable = batchRows.reduce((sum, b) => sum + b.quantity, 0);
    if (totalAvailable < requestedQty) {
      throw new Error(`Insufficient stock available for ${medicine.medicine_name}. Requested: ${requestedQty}, Available: ${totalAvailable}`);
    }

    // 4. Initialize MinHeap and insert batches
    const heap = new MinHeap();
    for (let batch of batchRows) {
      heap.insert(batch);
    }

    let remainingQty = requestedQty;
    const allocations = [];

    // 5. Progressively extract batches and allocate stock
    while (remainingQty > 0) {
      if (heap.isEmpty()) {
        throw new Error(`Insufficient active batches found to fulfill the allocation of ${requestedQty} units.`);
      }

      const batch = heap.extractMin();
      const toAllocate = Math.min(batch.quantity, remainingQty);
      
      const previousStock = batch.quantity;
      const newStock = previousStock - toAllocate;

      // Update the batch quantity in database
      await connection.query(
        'UPDATE batches SET quantity = ? WHERE batch_id = ?',
        [newStock, batch.batch_id]
      );

      // Create batch allocation link
      await connection.query(
        `INSERT INTO batch_allocations (order_item_id, batch_id, allocated_quantity) 
         VALUES (?, ?, ?)`,
        [orderItemId, batch.batch_id, toAllocate]
      );

      // Create stock movement audit record
      await connection.query(
        `INSERT INTO stock_movements (medicine_id, batch_id, movement_type, quantity, previous_stock, new_stock, reference_order_id, performed_by)
         VALUES (?, ?, 'ORDER_ALLOCATION', ?, ?, ?, ?, ?)`,
        [medicineId, batch.batch_id, toAllocate, previousStock, newStock, orderId, performedBy]
      );

      allocations.push({
        batch_id: batch.batch_id,
        batch_number: batch.batch_number,
        allocated_quantity: toAllocate,
        expiry_date: batch.expiry_date
      });

      remainingQty -= toAllocate;
    }

    // 6. Recalculate medicine total stock and update its status
    const [stockRows] = await connection.query(
      `SELECT COALESCE(SUM(quantity), 0) as total 
       FROM batches 
       WHERE medicine_id = ? AND status = 'ACTIVE' AND expiry_date > ?`,
      [medicineId, today]
    );
    const newTotalStock = stockRows[0].total;

    let newStatus = 'AVAILABLE';
    if (newTotalStock === 0) {
      newStatus = 'OUT OF STOCK';
    } else if (newTotalStock <= medicine.minimum_stock_level) {
      newStatus = 'LOW STOCK';
    }

    await connection.query(
      'UPDATE medicines SET total_stock = ?, status = ? WHERE medicine_id = ?',
      [newTotalStock, newStatus, medicineId]
    );

    return allocations;
  }
};

export default fefoService;
