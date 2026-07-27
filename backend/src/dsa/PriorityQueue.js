/**
 * Manually implemented Priority Queue Data Structure for B2B wholesale order processing.
 * Implemented using a Max Heap to support O(log n) enqueue and dequeue.
 * 
 * Priorities:
 * - 3 = VERIFIED CRITICAL HOSPITAL ORDER
 * - 2 = VERIFIED HOSPITAL PRIORITY ORDER
 * - 1 = NORMAL MEDICAL SHOP / PHARMACY ORDER
 * 
 * Tie-breaker:
 * - For identical priorities, the order with the earlier order_date/created_at is processed first (FIFO).
 * 
 * Time Complexity:
 * - Enqueue (insert): O(log n)
 * - Dequeue (extractMax): O(log n)
 * - Peek: O(1)
 * 
 * Space Complexity:
 * - O(N) where N is the number of orders in the queue.
 */

export class PriorityQueue {
  constructor() {
    this.heap = [];
  }

  getParentIndex(i) {
    return Math.floor((i - 1) / 2);
  }

  getLeftChildIndex(i) {
    return 2 * i + 1;
  }

  getRightChildIndex(i) {
    return 2 * i + 2;
  }

  swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  size() {
    return this.heap.length;
  }

  peek() {
    if (this.isEmpty()) return null;
    return this.heap[0];
  }

  /**
   * Compares order A and B. Returns true if A has higher precedence than B.
   * Priority levels: 3 (highest) to 1 (lowest).
   * If priority is equal, order with the older date comes first.
   * @param {object} a 
   * @param {object} b 
   * @returns {boolean}
   */
  compare(a, b) {
    if (a.priority !== b.priority) {
      return a.priority > b.priority; // Higher priority number comes first
    }
    // Tie-breaker: older date/time comes first
    const dateA = new Date(a.order_date || a.created_at).getTime();
    const dateB = new Date(b.order_date || b.created_at).getTime();
    return dateA < dateB;
  }

  /**
   * Enqueues an order.
   * @param {object} order - Order object containing { order_id, priority, order_date/created_at }
   */
  enqueue(order) {
    this.heap.push(order);
    this.heapifyUp();
  }

  heapifyUp() {
    let index = this.heap.length - 1;
    while (
      index > 0 && 
      this.compare(this.heap[index], this.heap[this.getParentIndex(index)])
    ) {
      const parentIdx = this.getParentIndex(index);
      this.swap(index, parentIdx);
      index = parentIdx;
    }
  }

  /**
   * Dequeues the highest precedence order.
   * @returns {object|null}
   */
  dequeue() {
    if (this.isEmpty()) return null;
    if (this.heap.length === 1) {
      return this.heap.pop();
    }

    const max = this.heap[0];
    this.heap[0] = this.heap.pop();
    this.heapifyDown();
    return max;
  }

  heapifyDown() {
    let index = 0;
    const length = this.heap.length;

    while (this.getLeftChildIndex(index) < length) {
      let largerChildIdx = this.getLeftChildIndex(index);
      const rightChildIdx = this.getRightChildIndex(index);

      if (
        rightChildIdx < length && 
        this.compare(this.heap[rightChildIdx], this.heap[largerChildIdx])
      ) {
        largerChildIdx = rightChildIdx;
      }

      if (this.compare(this.heap[index], this.heap[largerChildIdx])) {
        break; // Root is larger/higher priority than both children
      }

      this.swap(index, largerChildIdx);
      index = largerChildIdx;
    }
  }
}
export default PriorityQueue;
