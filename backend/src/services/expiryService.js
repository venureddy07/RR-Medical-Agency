import MinHeap from '../dsa/MinHeap.js';
import db from '../config/database.js';

export const expiryService = {
  /**
   * Fetches all active batches, organizes them in a MinHeap by expiry date,
   * and groups them into alerts categories.
   * 
   * Time Complexity:
   * - O(N log N) to insert N batches and extract them in sorted order.
   */
  async getExpiryAlerts() {
    const [batches] = await db.query(
      `SELECT b.batch_id, b.batch_number, b.quantity, b.expiry_date, b.status,
              m.medicine_name, m.brand_name, m.manufacturer
       FROM batches b
       JOIN medicines m ON b.medicine_id = m.medicine_id
       WHERE b.status = 'ACTIVE' AND b.quantity > 0`
    );

    const heap = new MinHeap();

    // Insert all batches into the MinHeap
    for (let batch of batches) {
      heap.insert(batch);
    }

    const categories = {
      expired: [],
      within30Days: [],
      within60Days: [],
      within90Days: [],
      safe: []
    };

    const today = new Date();
    
    // Define millisecond offsets
    const msInDay = 24 * 60 * 60 * 1000;

    // Extract sorted elements from MinHeap and group them
    while (!heap.isEmpty()) {
      const batch = heap.extractMin();
      const expiry = new Date(batch.expiry_date);
      const diffMs = expiry - today;
      const diffDays = Math.ceil(diffMs / msInDay);

      if (diffDays <= 0) {
        categories.expired.push({ ...batch, daysLeft: diffDays });
      } else if (diffDays <= 30) {
        categories.within30Days.push({ ...batch, daysLeft: diffDays });
      } else if (diffDays <= 60) {
        categories.within60Days.push({ ...batch, daysLeft: diffDays });
      } else if (diffDays <= 90) {
        categories.within90Days.push({ ...batch, daysLeft: diffDays });
      } else {
        categories.safe.push({ ...batch, daysLeft: diffDays });
      }
    }

    return categories;
  }
};

export default expiryService;
