# RR MEDICAL AGENCY

### Wholesale Medical Distribution & Order Management System

Welcome to the **RR Medical Agency** B2B Wholesale Portal, a highly interactive, responsive, full-stack distribution and order management platform built for verified retail medical stores, chemists, pharmacies, and corporate hospitals. 

This platform represents a robust college project showcasing the manual implementation of core **Data Structures and Algorithms (DSA)** in real-world, transaction-safe backend workflows.

---

## 📖 Table of Contents
1. [Business Model & Context](#business-model--context)
2. [Data Structures & Algorithms (DSA) Integrations](#data-structures--algorithms-dsa-integrations)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Database Blueprint](#database-blueprint)
6. [API Endpoints Directory](#api-endpoints-directory)
7. [Installation & Setup](#installation--setup)
8. [Running Verification Tests](#running-verification-tests)

---

## 🏢 Business Model & Context

**RR Medical Agency** operates strictly on a **B2B Wholesale** distribution model. 
* **Target Clients**: Registered pharmacies, hospital purchase managers, and medical retail shops.
* **Excluded Operations**: No retail patients, no single-unit OTC orders, and no direct prescription uploads.
* **Bulk Enforcement**: Bulk purchasing is enforced via Minimum Order Quantities (MOQ).
* **Licensing**: Access to billing and catalog rates is restricted until owner credentials, Drug License numbers, and GSTIN details are reviewed and approved by an Administrator.

---

## ⚡ Data Structures & Algorithms (DSA) Integrations

All DSA modules are manually coded without external library dependencies (`lodash`, `trie-search`, or SQL `LIKE` queries for prefix searches). They are directly integrated into the transaction flows:

| Data Structure / Algorithm | Technical Implementation | Integrated B2B Workflow | Time Complexity | File Link |
| :--- | :--- | :--- | :--- | :--- |
| **Trie** | `Trie.js` (Prefix-based character nodes, autocomplete) | Real-time Medicine Catalogue Autocomplete | $O(L)$ where $L$ is word length | [Trie.js](file:///C:/Users/venur/.gemini/antigravity/scratch/rr-medical-agency/backend/src/dsa/Trie.js) |
| **Min Heap** | `MinHeap.js` (Binary Heap tree, heapifyUp, heapifyDown) | FEFO (First-Expiry First-Out) Expiry Batch Management | $O(\log N)$ inserts / extracts | [MinHeap.js](file:///C:/Users/venur/.gemini/antigravity/scratch/rr-medical-agency/backend/src/dsa/MinHeap.js) |
| **Queue** | `Queue.js` (FIFO array/list structure, enqueue, dequeue) | Normal Medical Shop Order Processing | $O(1)$ operations | [Queue.js](file:///C:/Users/venur/.gemini/antigravity/scratch/rr-medical-agency/backend/src/dsa/Queue.js) |
| **Priority Queue** | `PriorityQueue.js` (Max/Min Priority array comparison) | Critical Hospital Order Operations Queue | $O(N)$ priority extraction | [PriorityQueue.js](file:///C:/Users/venur/.gemini/antigravity/scratch/rr-medical-agency/backend/src/dsa/PriorityQueue.js) |
| **Graph & Dijkstra** | `Graph.js` & `Dijkstra.js` (Adjacency list, relaxation) | Optimal Logistics Route Solver for Dispatches | $O(V^2)$ where $V$ is node count | [Dijkstra.js](file:///C:/Users/venur/.gemini/antigravity/scratch/rr-medical-agency/backend/src/dsa/Dijkstra.js) |
| **Merge Sort** | `Sorting.js` (Recursive divide-and-conquer) | Sales Sheet Reports & Medicine Sorting (In-Memory) | $O(N \log N)$ average/worst | [Sorting.js](file:///C:/Users/venur/.gemini/antigravity/scratch/rr-medical-agency/backend/src/dsa/Sorting.js) |

---

## 🛠️ Technology Stack

* **Frontend**: React (Vite), Tailwind CSS (sleek dark mode and professional glassmorphic UI cards), Lucide icons, Framer Motion, and Recharts.
* **Backend**: Node.js, Express REST API, CORS, JWT session cookies, and MySQL pool client.
* **Database**: MySQL Relational Database (14 indexed tables with structural foreign key rules).

---

## 📁 Project Structure

```
rr-medical-agency/
├── backend/
│   ├── src/
│   │   ├── config/          # MySQL database connection pool
│   │   ├── controllers/     # REST Controllers (auth, orders, medicines, deliveries)
│   │   ├── dsa/             # Manual JavaScript Data Structures & Algorithms
│   │   ├── middleware/      # JWT auth, role validation, error filters
│   │   ├── routes/          # Express API route registrations
│   │   ├── services/        # DSA integrations (FEFO service, Dijkstra service)
│   │   └── tests/           # verify-dsa unit tests
│   ├── .env                 # Environment configurations
│   ├── package.json         # Dependency configuration
│   └── server.js            # Express server bootstrap
│
├── database/
│   ├── schema.sql           # 14 Relational Tables design
│   └── seed.sql             # Mock seed data (30+ medicines, routes, customers)
│
└── frontend/
    ├── src/
    │   ├── components/      # Layout (Navbar, Sidebar) & UI (DataTable, SearchBar)
    │   ├── context/         # Auth, Cart, and Notification Context Providers
    │   ├── hooks/           # useAuth and custom states hooks
    │   ├── pages/           # Public pages, B2B user portal, admin portals
    │   ├── services/        # Client API axios wrappers
    │   ├── utils/           # formatters & constants (MOQ levels, roles)
    │   ├── App.jsx          # React router mappings
    │   └── main.jsx         # React DOM mount point
```

---

## 🗄️ Database Blueprint

The relational MySQL schema is structured into **14 relational tables** ensuring total transactional integrity:
1. `users` — Base authentication emails and role settings.
2. `customers` — GSTIN numbers, Drug License details, and addresses.
3. `staff` — Administrative manager profiles.
4. `medicines` — Safety stock limits and category definitions.
5. `batches` — Indent batch numbers, manufacturing dates, and expiry dates.
6. `orders` — Invoice totals, priorities, and payment states.
7. `order_items` — Unit rates, quantities, and GST rates.
8. `order_timeline` — Live tracker activity timestamps.
9. `batch_allocations` — FEFO linkages matching items to consumed batches.
10. `stock_movements` — Stock audit logs.
11. `nodes` — Logistics vertices (warehouses, medical stores).
12. `edges` — Shortest road distances between vertices (KM weights).
13. `deliveries` — Shipments tracking assigned couriers.
14. `notifications` — B2B alerts.

---

## 🔌 API Endpoints Directory

### 1. Authentication
* `POST /api/auth/register` — B2B Request Account form submission (State: PENDING).
* `POST /api/auth/login` — Sign in and verify roles.
* `POST /api/auth/logout` — De-authorize JWT session.
* `GET /api/auth/me` — Retrieve session status.

### 2. Medicines & Autocomplete Trie
* `GET /api/medicines` — Fetch wholesale catalog.
* `GET /api/medicines/autocomplete?q=...` — Character prefix search querying `Trie.getSuggestions()`.
* `POST /api/medicines` — CRUD: Insert new product (Admin).
* `PUT /api/medicines/:id` — CRUD: Update details.
* `DELETE /api/medicines/:id` — CRUD: Deactivate.

### 3. Inventory & Batches Min Heap
* `POST /api/inventory/batch` — Record stock batch (Mfg/Expiry parameters).
* `GET /api/inventory/low-stock` — List items below threshold level.
* `GET /api/inventory/expiry-alerts` — Gathers batches sorted using `MinHeap` expiry priorities.
* `DELETE /api/inventory/batch/:id` — Deactivate expired batches.

### 4. Orders & Queue processing
* `POST /api/orders` — Place order (validates MOQ, enqueues order in FIFO queue).
* `GET /api/orders/queue?type=fifo` — Retrieve Normal Medical Shop queue.
* `GET /api/orders/queue?type=priority` — Retrieve Hospital queue sorted by verified priority.
* `POST /api/orders/:id/accept` — Processes order using **FEFO** batch allocation and moves stock.
* `PUT /api/orders/:id/status` — Advance timeline (ACCEPTED -> PROCESSING -> PACKED -> DISPATCHED -> DELIVERED).
* `GET /api/orders/reorder-validate/:id` — Validates items availability for duplication.

### 5. Deliveries & Dijkstra routing
* `GET /api/deliveries/solve-route` — Compute optimal path to a destination node using Dijkstra's algorithm.
* `GET /api/deliveries/graph` — Retrieve adjacency list representations.
* `POST /api/deliveries/:id/assign` — Assign courier staff.
* `PUT /api/deliveries/:id/status` — Toggle dispatch status.

### 6. Reports & Merge Sort
* `GET /api/reports/sales` — Aggregate dates sales sorted via Merge Sort.
* `GET /api/reports/top-medicines` — Top selling products sorted via Merge Sort.
* `GET /api/reports/customer-purchases` — Client B2B orders count sorted via Merge Sort.

---

## ⚙️ Installation & Setup

### Prerequisites
* MySQL Server (running at port `3306`)
* Node.js (v18+)

### 1. Database Setup
1. Log into your MySQL console:
   ```sql
   mysql -u root -p
   ```
2. Create the target database:
   ```sql
   CREATE DATABASE rr_medical_agency;
   ```
3. Load the schema structures:
   ```bash
   mysql -u root -p rr_medical_agency < database/schema.sql
   ```
4. Load the mock seeds:
   ```bash
   mysql -u root -p rr_medical_agency < database/seed.sql
   ```

### 2. Backend Installation
1. Go to backend directory:
   ```bash
   cd backend
   ```
2. Create `.env` file from the template:
   ```bash
   cp .env.example .env
   ```
3. Update connection parameters inside `.env` to match your MySQL user/password settings.
4. Install backend dependencies and launch server:
   ```bash
   npm install
   npm start
   ```

### 3. Frontend Installation
1. Go to frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Launch React Vite local server:
   ```bash
   npm run dev
   ```

---

## 🧪 Running Verification Tests

Run the backend DSA unit tests to confirm character tries, heaps, queue mechanisms, Dijkstra relaxations, and sorting outputs are functioning correctly:

```powershell
# Inside backend/ directory:
& 'C:\Users\venur\AppData\Local\ms-playwright-go\1.57.0\node.exe' src/tests/verify-dsa.js
```
Expected output: **25 PASSES, 0 FAILURES**.

---
*Created for evaluation and academic review of Data Structures & Algorithms applied in commercial B2B operations.*
