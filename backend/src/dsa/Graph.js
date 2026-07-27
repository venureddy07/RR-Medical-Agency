/**
 * Manually implemented Graph Data Structure using an Adjacency List.
 * Represents the B2B delivery network where vertices (nodes) are RR Medical Agency warehouse
 * and customer points (Medical Shops, Pharmacies, Hospitals), and edge weights are distances (km).
 * 
 * Time Complexity:
 * - Add Node: O(1)
 * - Add Edge: O(1)
 * - Get Neighbors: O(1) lookup
 * 
 * Space Complexity:
 * - O(V + E) where V is the number of delivery points (nodes) and E is the road connections (edges).
 */

export class Graph {
  constructor() {
    this.adjacencyList = new Map();
  }

  /**
   * Adds a vertex (delivery node) to the graph.
   * @param {string} node - Unique node identifier (e.g. Node ID or Business Name)
   */
  addNode(node) {
    if (!this.adjacencyList.has(node)) {
      this.adjacencyList.set(node, []);
    }
  }

  /**
   * Adds an undirected edge (road connection) with a distance weight.
   * @param {string} source 
   * @param {string} destination 
   * @param {number} distance - Distance in kilometers
   */
  addEdge(source, destination, distance) {
    // Ensure nodes exist
    this.addNode(source);
    this.addNode(destination);

    // Parse distance as number
    const weight = parseFloat(distance);

    // Prevent duplicate edges
    const sourceNeighbors = this.adjacencyList.get(source);
    if (!sourceNeighbors.some(edge => edge.node === destination)) {
      sourceNeighbors.push({ node: destination, weight });
    }

    const destNeighbors = this.adjacencyList.get(destination);
    if (!destNeighbors.some(edge => edge.node === source)) {
      destNeighbors.push({ node: source, weight });
    }
  }

  /**
   * Returns neighbor edges of a node.
   * @param {string} node 
   * @returns {Array} List of { node, weight } objects
   */
  getNeighbors(node) {
    return this.adjacencyList.get(node) || [];
  }

  /**
   * Returns all vertices in the graph.
   * @returns {IterableIterator<string>}
   */
  getNodes() {
    return this.adjacencyList.keys();
  }

  /**
   * Formats and prints the graph for debugging and reporting.
   * @returns {string} String representation of adjacency list
   */
  displayGraph() {
    let output = "";
    for (let [node, edges] of this.adjacencyList.entries()) {
      const connections = edges.map(e => `${e.node} (${e.weight} km)`).join(", ");
      output += `${node} -> [ ${connections} ]\n`;
    }
    return output;
  }
}
export default Graph;
