/**
 * Manually implemented Min Heap Data Structure for Expiry Priority and FEFO Allocation.
 * Organizes medicine batches based on their expiry date. The batch with the nearest expiry date is at the root.
 * 
 * Time Complexity:
 * - Insert: O(log n)
 * - Extract Min: O(log n)
 * - Peek: O(1)
 * - Heapify Up / Down: O(log n)
 * 
 * Space Complexity:
 * - O(n) where n is the number of batches currently stored in the Heap.
 */

export class MinHeap {
  constructor() {
    this.heap = [];
  }

  /**
   * Helper to get parent index.
   */
  getParentIndex(i) {
    return Math.floor((i - 1) / 2);
  }

  /**
   * Helper to get left child index.
   */
  getLeftChildIndex(i) {
    return 2 * i + 1;
  }

  /**
   * Helper to get right child index.
   */
  getRightChildIndex(i) {
    return 2 * i + 2;
  }

  /**
   * Swaps elements at index i and j.
   */
  swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }

  /**
   * Checks if heap is empty.
   * @returns {boolean}
   */
  isEmpty() {
    return this.heap.length === 0;
  }

  /**
   * Returns current size of heap.
   * @returns {number}
   */
  size() {
    return this.heap.length;
  }

  /**
   * Peeks the element with the nearest expiry without removing it.
   * @returns {object|null}
   */
  peek() {
    if (this.isEmpty()) return null;
    return this.heap[0];
  }

  /**
   * Compares two batches by expiry date.
   * Earliest expiry date comes first. If equal, compares quantity or batch ID.
   * @param {object} a 
   * @param {object} b 
   * @returns {boolean} True if a has an earlier expiry than b
   */
  compare(a, b) {
    const dateA = new Date(a.expiry_date).getTime();
    const dateB = new Date(b.expiry_date).getTime();
    if (dateA !== dateB) {
      return dateA < dateB;
    }
    // Tie-breaker: smaller quantity or smaller ID
    return a.batch_id < b.batch_id;
  }

  /**
   * Inserts a batch into the heap.
   * @param {object} batch - Batch object containing { batch_id, expiry_date, quantity, ... }
   */
  insert(batch) {
    this.heap.push(batch);
    this.heapifyUp();
  }

  /**
   * Restores the min-heap property by bubbles up the last element.
   */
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
   * Extracts and returns the min element (earliest expiry batch).
   * @returns {object|null}
   */
  extractMin() {
    if (this.isEmpty()) return null;
    if (this.heap.length === 1) {
      return this.heap.pop();
    }

    const min = this.heap[0];
    this.heap[0] = this.heap.pop();
    this.heapifyDown();
    return min;
  }

  /**
   * Restores the min-heap property by bubbling down the root element.
   */
  heapifyDown() {
    let index = 0;
    const length = this.heap.length;

    while (this.getLeftChildIndex(index) < length) {
      let smallerChildIdx = this.getLeftChildIndex(index);
      const rightChildIdx = this.getRightChildIndex(index);

      if (
        rightChildIdx < length && 
        this.compare(this.heap[rightChildIdx], this.heap[smallerChildIdx])
      ) {
        smallerChildIdx = rightChildIdx;
      }

      if (this.compare(this.heap[index], this.heap[smallerChildIdx])) {
        break; // Root is smaller than both children
      }

      this.swap(index, smallerChildIdx);
      index = smallerChildIdx;
    }
  }
}
export default MinHeap;
