/**
 * Manually implemented Merge Sort Algorithm.
 * Stable sorting algorithm used to sort object arrays by property keys.
 * 
 * Time Complexity:
 * - Best Case: O(n log n)
 * - Average Case: O(n log n)
 * - Worst Case: O(n log n)
 * 
 * Space Complexity:
 * - O(n) auxiliary space for merging arrays.
 */

export class Sorting {
  /**
   * Sorts an array of objects by a specific key.
   * @param {Array} array - Array to sort
   * @param {string} key - Object property key to compare
   * @param {string} direction - 'asc' for ascending, 'desc' for descending
   * @returns {Array} Sorted new array
   */
  static mergeSort(array, key, direction = 'asc') {
    if (!Array.isArray(array)) return [];
    if (array.length <= 1) return [...array];

    // Clone array to avoid modifying original in-place
    const clone = [...array];
    return this._mergeSort(clone, key, direction.toLowerCase());
  }

  static _mergeSort(array, key, direction) {
    if (array.length <= 1) return array;

    const mid = Math.floor(array.length / 2);
    const left = array.slice(0, mid);
    const right = array.slice(mid);

    return this.merge(
      this._mergeSort(left, key, direction),
      this._mergeSort(right, key, direction),
      key,
      direction
    );
  }

  static merge(left, right, key, direction) {
    const result = [];
    let lIndex = 0;
    let rIndex = 0;

    while (lIndex < left.length && rIndex < right.length) {
      let comparison;
      const valA = left[lIndex][key];
      const valB = right[rIndex][key];

      // Handle undefined/null values
      if (valA === undefined || valA === null) {
        comparison = true; // Push undefined values to the end
      } else if (valB === undefined || valB === null) {
        comparison = false;
      } else if (typeof valA === 'string' && typeof valB === 'string') {
        comparison = valA.localeCompare(valB) <= 0;
      } else if (valA instanceof Date && valB instanceof Date) {
        comparison = valA.getTime() <= valB.getTime();
      } else {
        // Numeric or boolean comparison
        comparison = valA <= valB;
      }

      // Reverse comparison result if descending
      if (direction === 'desc') {
        comparison = !comparison;
      }

      if (comparison) {
        result.push(left[lIndex]);
        lIndex++;
      } else {
        result.push(right[rIndex]);
        rIndex++;
      }
    }

    // Append remaining elements
    return result.concat(left.slice(lIndex)).concat(right.slice(rIndex));
  }
}
export default Sorting;
