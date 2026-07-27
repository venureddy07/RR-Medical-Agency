import Graph from '../dsa/Graph.js';
import Dijkstra from '../dsa/Dijkstra.js';
import db from '../config/database.js';

export const deliveryRouteService = {
  /**
   * Builds the delivery network Graph from SQL data and calculates the shortest route.
   * 
   * @param {string} startNodeName - Starting location name (typically 'RR MEDICAL AGENCY')
   * @param {string} endNodeName - Destination customer location name
   * @returns {Promise<object>} { distance: number, path: Array }
   */
  async getShortestRoute(startNodeName = 'RR MEDICAL AGENCY', endNodeName) {
    if (!endNodeName) {
      throw new Error("Destination node name is required.");
    }

    // 1. Fetch nodes from DB
    const [nodes] = await db.query('SELECT node_name FROM delivery_nodes');
    
    // 2. Fetch edges from DB
    const [edges] = await db.query(
      `SELECT n1.node_name as source, n2.node_name as destination, e.distance_km 
       FROM delivery_edges e
       JOIN delivery_nodes n1 ON e.source_node_id = n1.node_id
       JOIN delivery_nodes n2 ON e.destination_node_id = n2.node_id`
    );

    // 3. Construct manual Graph
    const graph = new Graph();
    
    for (let node of nodes) {
      graph.addNode(node.node_name);
    }

    for (let edge of edges) {
      graph.addEdge(edge.source, edge.destination, edge.distance_km);
    }

    // 4. Calculate route using manual Dijkstra implementation
    const result = Dijkstra.findShortestPath(graph, startNodeName, endNodeName);
    
    return {
      startLocation: startNodeName,
      destination: endNodeName,
      shortestDistance: result.distance,
      path: result.path,
      algorithmUsed: "Dijkstra's Shortest Path Algorithm",
      adjacencyList: Object.fromEntries(
        Array.from(graph.adjacencyList.entries()).map(([node, edges]) => [
          node, 
          edges.map(e => ({ node: e.node, weight: e.weight }))
        ])
      )
    };
  }
};

export default deliveryRouteService;
