/**
 * Manually implemented Queue Data Structure for FIFO Wholesale Order Processing.
 * Uses an index pointer to ensure true O(1) performance for both enqueue and dequeue operations,
 * avoiding the O(n) penalty of array.shift().
 * 
 * Time Complexity:
 * - Enqueue: O(1)
 * - Dequeue: O(1)
 * - Front: O(1)
 * - Size: O(1)
 * - IsEmpty: O(1)
 * 
 * Space Complexity:
 * - O(N) where N is the total elements queued.
 */

export class Queue {
  constructor() {
    this.items = [];
    this.headIndex = 0;
    this.tailIndex = 0;
  }

  /**
   * Adds an item to the back of the queue.
   * @param {any} element 
   */
  enqueue(element) {
    this.items[this.tailIndex] = element;
    this.tailIndex++;
  }

  /**
   * Removes and returns the item from the front of the queue.
   * Returns null if queue is empty.
   * @returns {any|null}
   */
  dequeue() {
    if (this.isEmpty()) return null;
    const element = this.items[this.headIndex];
    // Optional: Clean up array references to avoid memory leaks
    this.items[this.headIndex] = undefined;
    this.headIndex++;
    
    // Reset indices if queue is completely empty
    if (this.headIndex === this.tailIndex) {
      this.headIndex = 0;
      this.tailIndex = 0;
      this.items = [];
    }
    
    return element;
  }

  /**
   * Returns the item at the front of the queue without removing it.
   * @returns {any|null}
   */
  front() {
    if (this.isEmpty()) return null;
    return this.items[this.headIndex];
  }

  /**
   * Checks if queue is empty.
   * @returns {boolean}
   */
  isEmpty() {
    return this.tailIndex - this.headIndex === 0;
  }

  /**
   * Returns size of the queue.
   * @returns {number}
   */
  size() {
    return this.tailIndex - this.headIndex;
  }
}
export default Queue;
