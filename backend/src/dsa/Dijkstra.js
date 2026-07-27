/**
 * Manually implemented Dijkstra's Shortest Path Algorithm.
 * Solves the single-source shortest path problem on the delivery graph.
 * 
 * Time Complexity:
 * - O(V^2 + E) where V is the number of vertices and E is the number of edges.
 *   Uses a linear scan to find the minimum distance vertex, which is optimal and 
 *   extremely reliable for medium-sized networks (e.g. B2B warehouses and delivery nodes).
 * 
 * Space Complexity:
 * - O(V) to store distances, visited status, and previous node pointers.
 */

export class Dijkstra {
  /**
   * Calculates the shortest path between startNode and endNode in a Graph.
   * @param {Graph} graph - Instance of Graph class
   * @param {string} startNode - Starting node name/ID
   * @param {string} endNode - Destination node name/ID
   * @returns {object} { distance: number, path: string[] }
   */
  static findShortestPath(graph, startNode, endNode) {
    const distances = {};
    const previous = {};
    const unvisited = new Set();
    const nodes = Array.from(graph.getNodes());

    // 1. Initialization
    for (let node of nodes) {
      distances[node] = Infinity;
      previous[node] = null;
      unvisited.add(node);
    }
    
    // Check if start node exists
    if (!unvisited.has(startNode)) {
      return { distance: Infinity, path: [] };
    }

    distances[startNode] = 0;

    // 2. Loop until all nodes are visited or destination is reached
    while (unvisited.size > 0) {
      // Find the unvisited node with the smallest distance
      let current = null;
      for (let node of unvisited) {
        if (current === null || distances[node] < distances[current]) {
          current = node;
        }
      }

      // If the smallest distance is Infinity, remaining nodes are unreachable
      if (current === null || distances[current] === Infinity) {
        break;
      }

      // If we reached the destination, we can stop early
      if (current === endNode) {
        break;
      }

      // Remove current from unvisited set
      unvisited.delete(current);

      // Relax neighbor distances
      const neighbors = graph.getNeighbors(current);
      for (let neighbor of neighbors) {
        const neighborNode = neighbor.node;
        const weight = neighbor.weight;

        // Skip already visited neighbors
        if (!unvisited.has(neighborNode)) continue;

        const altDistance = distances[current] + weight;
        if (altDistance < distances[neighborNode]) {
          distances[neighborNode] = altDistance;
          previous[neighborNode] = current;
        }
      }
    }

    // 3. Reconstruct path
    const path = [];
    let current = endNode;
    
    if (distances[endNode] !== Infinity) {
      while (current !== null) {
        path.unshift(current);
        current = previous[current];
      }
    }

    return {
      distance: distances[endNode] === Infinity ? -1 : parseFloat(distances[endNode].toFixed(2)),
      path: distances[endNode] === Infinity ? [] : path
    };
  }
}
export default Dijkstra;
