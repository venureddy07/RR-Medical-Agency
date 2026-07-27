/**
 * Manually implemented Trie Data Structure for Medicine Autocomplete Search Suggestions.
 * 
 * Time Complexity:
 * - Insert: O(L) where L is the length of the medicine name.
 * - Search: O(L) to check if a full word exists.
 * - StartsWith: O(L) to check if a prefix exists.
 * - GetSuggestions: O(L + K) where L is the prefix length and K is the number of nodes in the subtree.
 * 
 * Space Complexity:
 * - O(N * L) where N is the number of medicines inserted and L is the average length of a name.
 */

class TrieNode {
  constructor() {
    this.children = {};
    this.isEndOfWord = false;
    this.medicines = []; // Stores matching medicine objects to prevent redundant DB queries
  }
}

export class Trie {
  constructor() {
    this.root = new TrieNode();
  }

  /**
   * Inserts a medicine name and its details into the Trie.
   * @param {string} name - The medicine name (e.g. "Paracetamol 500mg")
   * @param {object} medicineData - Complete medicine metadata from DB
   */
  insert(name, medicineData) {
    if (!name || typeof name !== 'string') return;
    
    let current = this.root;
    const normalized = name.toLowerCase().trim();

    for (let char of normalized) {
      if (!current.children[char]) {
        current.children[char] = new TrieNode();
      }
      current = current.children[char];
    }
    current.isEndOfWord = true;
    
    // Avoid duplicates in the node list
    if (!current.medicines.some(m => m.medicine_id === medicineData.medicine_id)) {
      current.medicines.push(medicineData);
    }
  }

  /**
   * Checks if a full word exists in the Trie.
   * @param {string} word 
   * @returns {boolean}
   */
  search(word) {
    if (!word) return false;
    let current = this.root;
    const normalized = word.toLowerCase().trim();

    for (let char of normalized) {
      if (!current.children[char]) return false;
      current = current.children[char];
    }
    return current.isEndOfWord;
  }

  /**
   * Checks if a prefix exists in the Trie.
   * @param {string} prefix 
   * @returns {boolean}
   */
  startsWith(prefix) {
    if (!prefix) return false;
    let current = this.root;
    const normalized = prefix.toLowerCase().trim();

    for (let char of normalized) {
      if (!current.children[char]) return false;
      current = current.children[char];
    }
    return true;
  }

  /**
   * Recursively traverses from a node to collect all medicines stored at end-of-word nodes.
   * @param {TrieNode} node 
   * @param {Array} list - Collector array
   */
  _collectAllMedicines(node, list) {
    if (node.isEndOfWord) {
      list.push(...node.medicines);
    }
    for (let char in node.children) {
      this._collectAllMedicines(node.children[char], list);
    }
  }

  /**
   * Fetches suggestions for a given prefix.
   * Supports autocomplete for name, brand name, and composition.
   * @param {string} prefix 
   * @param {number} limit - Maximum suggestion list size
   * @returns {Array} List of matching medicine objects
   */
  getSuggestions(prefix, limit = 10) {
    if (!prefix || prefix.trim().length === 0) return [];
    
    let current = this.root;
    const normalized = prefix.toLowerCase().trim();

    // Traverse to the end of the prefix
    for (let char of normalized) {
      if (!current.children[char]) {
        return []; // No matches found
      }
      current = current.children[char];
    }

    const suggestions = [];
    this._collectAllMedicines(current, suggestions);
    
    // Deduplicate suggestions based on medicine_id
    const seen = new Set();
    const uniqueSuggestions = [];
    for (const item of suggestions) {
      if (!seen.has(item.medicine_id)) {
        seen.add(item.medicine_id);
        uniqueSuggestions.push(item);
      }
    }

    return uniqueSuggestions.slice(0, limit);
  }
}
export default Trie;
