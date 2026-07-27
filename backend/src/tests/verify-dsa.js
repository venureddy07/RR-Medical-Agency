import Trie from '../dsa/Trie.js';
import MinHeap from '../dsa/MinHeap.js';
import Queue from '../dsa/Queue.js';
import PriorityQueue from '../dsa/PriorityQueue.js';
import Graph from '../dsa/Graph.js';
import Dijkstra from '../dsa/Dijkstra.js';
import Sorting from '../dsa/Sorting.js';

async function runTests() {
  console.log("=========================================");
  console.log("   RR MEDICAL AGENCY - DSA UNIT TESTS   ");
  console.log("=========================================\n");

  let passes = 0;
  let failures = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passes++;
    } else {
      console.error(`[FAIL] ${message}`);
      failures++;
    }
  }

  // --- 1. TRIE TEST ---
  try {
    console.log("--- Testing Trie (Medicine Autocomplete) ---");
    const trie = new Trie();
    const meds = [
      { medicine_id: 1, medicine_name: "Paracetamol 650mg", brand_name: "Dolo 650" },
      { medicine_id: 2, medicine_name: "Paracetamol 500mg", brand_name: "Dolo 500" },
      { medicine_id: 3, medicine_name: "Amoxicillin 500mg", brand_name: "Novamox" }
    ];

    trie.insert("Paracetamol 650mg", meds[0]);
    trie.insert("Paracetamol 500mg", meds[1]);
    trie.insert("Amoxicillin 500mg", meds[2]);

    assert(trie.search("Paracetamol 650mg") === true, "Should find exact word 'Paracetamol 650mg'");
    assert(trie.search("Paracetamol") === false, "Should not match partial word without isEndOfWord");
    assert(trie.startsWith("para") === true, "Should find prefix 'para'");
    
    const suggestions = trie.getSuggestions("para");
    assert(suggestions.length === 2, "Should get 2 suggestions for 'para'");
    assert(suggestions.some(m => m.brand_name === "Dolo 650"), "Should include Dolo 650");
    console.log("");
  } catch (err) {
    console.error("Trie Test Error:", err);
    failures++;
  }

  // --- 2. MIN HEAP TEST ---
  try {
    console.log("--- Testing Min Heap (Batch Expiry) ---");
    const heap = new MinHeap();
    heap.insert({ batch_id: 101, expiry_date: "2027-01-30" });
    heap.insert({ batch_id: 102, expiry_date: "2026-08-15" });
    heap.insert({ batch_id: 103, expiry_date: "2027-07-31" });

    assert(heap.peek().batch_id === 102, "Root should be earliest expiry (2026-08-15)");
    
    const min1 = heap.extractMin();
    assert(min1.batch_id === 102, "Extracted min should be Batch 102");
    
    const min2 = heap.extractMin();
    assert(min2.batch_id === 101, "Next extracted min should be Batch 101");
    console.log("");
  } catch (err) {
    console.error("Min Heap Test Error:", err);
    failures++;
  }

  // --- 3. QUEUE TEST ---
  try {
    console.log("--- Testing Queue (FIFO Order Queue) ---");
    const queue = new Queue();
    queue.enqueue({ id: 101, name: "Order A" });
    queue.enqueue({ id: 102, name: "Order B" });

    assert(queue.size() === 2, "Size should be 2");
    assert(queue.front().id === 101, "Front should be Order A");
    
    const item1 = queue.dequeue();
    assert(item1.id === 101, "Dequeued item should be Order A");
    assert(queue.size() === 1, "Size should now be 1");
    
    const item2 = queue.dequeue();
    assert(item2.id === 102, "Next dequeued item should be Order B");
    assert(queue.isEmpty() === true, "Queue should be empty");
    console.log("");
  } catch (err) {
    console.error("Queue Test Error:", err);
    failures++;
  }

  // --- 4. PRIORITY QUEUE TEST ---
  try {
    console.log("--- Testing Priority Queue (Order Operations) ---");
    const pq = new PriorityQueue();
    // 3 = Critical Hospital, 2 = Priority Hospital, 1 = Normal Shop
    pq.enqueue({ id: 1, priority: 1, created_at: "2026-07-14T09:00:00" }); // Normal
    pq.enqueue({ id: 2, priority: 3, created_at: "2026-07-14T10:00:00" }); // Critical
    pq.enqueue({ id: 3, priority: 2, created_at: "2026-07-14T09:30:00" }); // Priority
    pq.enqueue({ id: 4, priority: 3, created_at: "2026-07-14T08:00:00" }); // Critical, but earlier!

    assert(pq.size() === 4, "PQ size should be 4");
    
    const first = pq.dequeue();
    assert(first.id === 4, "First dequeued should be ID 4 (Critical, earlier date)");
    
    const second = pq.dequeue();
    assert(second.id === 2, "Second dequeued should be ID 2 (Critical, later date)");
    
    const third = pq.dequeue();
    assert(third.id === 3, "Third dequeued should be ID 3 (Priority)");
    console.log("");
  } catch (err) {
    console.error("Priority Queue Test Error:", err);
    failures++;
  }

  // --- 5. GRAPH & DIJKSTRA TEST ---
  try {
    console.log("--- Testing Graph & Dijkstra (Shortest Path) ---");
    const graph = new Graph();
    graph.addNode("A");
    graph.addNode("B");
    graph.addNode("C");
    graph.addNode("D");

    graph.addEdge("A", "B", 4);
    graph.addEdge("A", "C", 2);
    graph.addEdge("B", "D", 5);
    graph.addEdge("C", "B", 1);
    graph.addEdge("C", "D", 8);

    // Path from A to D:
    // Route 1: A -> B -> D = 4 + 5 = 9 km
    // Route 2: A -> C -> B -> D = 2 + 1 + 5 = 8 km
    // Route 3: A -> C -> D = 2 + 8 = 10 km
    
    const route = Dijkstra.findShortestPath(graph, "A", "D");
    assert(route.distance === 8, "Shortest distance A -> D should be 8 km");
    assert(JSON.stringify(route.path) === JSON.stringify(["A", "C", "B", "D"]), "Path should be A -> C -> B -> D");
    console.log("");
  } catch (err) {
    console.error("Graph/Dijkstra Test Error:", err);
    failures++;
  }

  // --- 6. MERGE SORT TEST ---
  try {
    console.log("--- Testing Merge Sort (Reports/Catalog) ---");
    const items = [
      { id: 1, name: "Dolo", price: 26.50 },
      { id: 2, name: "Azee", price: 71.00 },
      { id: 3, name: "Omez", price: 32.50 },
      { id: 4, name: "Pan", price: 78.00 }
    ];

    const sortedAsc = Sorting.mergeSort(items, "price", "asc");
    assert(sortedAsc[0].name === "Dolo" && sortedAsc[3].name === "Pan", "Sort ascending should order by price (26.50 to 78.00)");
    
    const sortedDesc = Sorting.mergeSort(items, "name", "desc");
    assert(sortedDesc[0].name === "Pan" && sortedDesc[3].name === "Azee", "Sort descending should order alphabetically (Pan, Omez, Dolo, Azee)");
    console.log("");
  } catch (err) {
    console.error("Merge Sort Test Error:", err);
    failures++;
  }

  // --- 7. MOCK FEFO ALLOCATION TEST ---
  try {
    console.log("--- Testing Mock FEFO Stock Allocation ---");
    // Simulated batches
    const mockBatches = [
      { batch_id: 1, batch_number: "B1", quantity: 30, expiry_date: "2026-08-15" },
      { batch_id: 2, batch_number: "B2", quantity: 100, expiry_date: "2027-01-30" },
      { batch_id: 3, batch_number: "B3", quantity: 250, expiry_date: "2027-07-31" }
    ];

    const requestedQty = 50;
    const heap = new MinHeap();
    for (let batch of mockBatches) {
      heap.insert(batch);
    }

    let remainingQty = requestedQty;
    const allocations = [];

    while (remainingQty > 0) {
      const batch = heap.extractMin();
      const toAllocate = Math.min(batch.quantity, remainingQty);
      allocations.push({
        batch_number: batch.batch_number,
        allocated_quantity: toAllocate
      });
      remainingQty -= toAllocate;
    }

    assert(allocations.length === 2, "Should allocate from 2 batches");
    assert(allocations[0].batch_number === "B1" && allocations[0].allocated_quantity === 30, "Should take 30 from earliest Batch B1");
    assert(allocations[1].batch_number === "B2" && allocations[1].allocated_quantity === 20, "Should take remaining 20 from Batch B2");
    console.log("");
  } catch (err) {
    console.error("FEFO Test Error:", err);
    failures++;
  }

  console.log("=========================================");
  console.log(`TEST RUN COMPLETE: ${passes} PASSES, ${failures} FAILURES`);
  console.log("=========================================");
  if (failures > 0) {
    process.exit(1);
  }
}

runTests();
