import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Boxes, AlertTriangle, ArrowDownUp, Bell } from 'lucide-react';
import inventoryService from '../../services/inventoryService.js';
import medicineService from '../../services/medicineService.js';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';

export const InventoryPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('stock'); // 'stock', 'low', 'movements'
  const [stockList, setStockList] = useState([]);
  const [lowStockList, setLowStockList] = useState([]);
  const [movementsList, setMovementsList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      setIsLoading(true);
      if (activeTab === 'stock') {
        const meds = await medicineService.getAll();
        setStockList(meds);
      } else if (activeTab === 'low') {
        const low = await inventoryService.getLowStock();
        setLowStockList(low);
      } else if (activeTab === 'movements') {
        const mv = await inventoryService.getMovements();
        setMovementsList(mv);
      }
    } catch (e) {
      console.error("Failed to load inventory data", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const stockColumns = [
    { header: 'Medicine ID', accessor: 'medicine_id', cell: (row) => <span className="font-bold">#MED-{row.medicine_id}</span> },
    { header: 'Medicine Name', accessor: 'medicine_name', cell: (row) => (
      <div>
        <span className="font-semibold text-slate-800">{row.medicine_name}</span>
        <span className="block text-[10px] text-slate-400 font-mono">{row.brand_name}</span>
      </div>
    ) },
    { header: 'Category', accessor: 'category' },
    { header: 'Wholesale Rate', accessor: 'wholesale_price', cell: (row) => <span className="font-semibold text-brand-accent">{formatCurrency(row.wholesale_price)}</span> },
    { header: 'Safety Level', accessor: 'minimum_stock_level', cell: (row) => <span>{row.minimum_stock_level} Packs</span> },
    { header: 'Current Total Stock', accessor: 'total_stock', cell: (row) => <span className={`font-bold ${row.total_stock <= row.minimum_stock_level ? 'text-danger' : 'text-slate-700'}`}>{row.total_stock} Packs</span> },
    { header: 'Status', accessor: 'status', cell: (row) => <StatusBadge status={row.status} /> },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <button
          onClick={() => navigate(`/admin/medicines/${row.medicine_id}`)}
          className="rounded-lg bg-brand-blue/10 hover:bg-brand-blue text-brand-blue hover:text-white px-3 py-1.5 text-xs font-semibold transition-colors"
        >
          Manage Batches
        </button>
      )
    }
  ];

  const lowColumns = [
    { header: 'Medicine ID', accessor: 'medicine_id', cell: (row) => <span className="font-bold">#MED-{row.medicine_id}</span> },
    { header: 'Name / Brand', accessor: 'medicine_name', cell: (row) => (
      <div>
        <span className="font-semibold text-slate-800">{row.medicine_name}</span>
        <span className="block text-[10px] text-slate-400 font-mono">{row.brand_name}</span>
      </div>
    ) },
    { header: 'Safety Level Threshold', accessor: 'minimum_stock_level', cell: (row) => <span>{row.minimum_stock_level} Packs</span> },
    { header: 'Current Total Stock', accessor: 'total_stock', cell: (row) => <span className="font-bold text-danger">{row.total_stock} Packs</span> },
    { header: 'Status', accessor: 'status', cell: (row) => <StatusBadge status={row.status} /> },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <button
          onClick={() => navigate(`/admin/medicines/${row.medicine_id}`)}
          className="rounded-lg bg-brand-blue hover:bg-brand-navy text-white px-3 py-1.5 text-xs font-semibold"
        >
          Refill Batches
        </button>
      )
    }
  ];

  const movementColumns = [
    { header: 'Movement ID', accessor: 'movement_id', cell: (row) => <span className="font-bold">#SM-{row.movement_id}</span> },
    { header: 'Medicine Name', accessor: 'medicine_name', cell: (row) => (
      <div>
        <span className="font-semibold text-slate-800">{row.medicine_name}</span>
        <span className="block text-[10px] text-slate-400 font-mono">Batch: {row.batch_number}</span>
      </div>
    ) },
    { header: 'Movement Type', accessor: 'movement_type', cell: (row) => <span className={`inline-block font-bold text-xs ${row.movement_type === 'STOCK_IN' ? 'text-success' : row.movement_type === 'ORDER_ALLOCATION' ? 'text-brand-blue' : 'text-slate-500'}`}>{row.movement_type.replace('_', ' ')}</span> },
    { header: 'Quantity Change', accessor: 'quantity', cell: (row) => <span className="font-bold">{row.movement_type === 'STOCK_IN' || row.movement_type === 'ORDER_CANCEL_RETURN' ? `+${row.quantity}` : `-${row.quantity}`} Packs</span> },
    { header: 'Audit Levels', accessor: 'new_stock', cell: (row) => <span className="text-xs text-slate-500">Prev: {row.previous_stock} → New: {row.new_stock}</span> },
    { header: 'Operator', accessor: 'performed_by', cell: (row) => <span className="text-xs font-mono text-slate-500">{row.performed_by.split('@')[0]}</span> },
    { header: 'Timestamp', accessor: 'created_at', cell: (row) => <span className="text-xs text-slate-400">{formatDate(row.created_at)}</span> }
  ];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Inventory Distribution Management</h1>
          <p className="text-xs text-slate-500">Track current warehouse quantities, audit movements, and view safety margins.</p>
        </div>
        
        {/* Link to Expiry page */}
        <Link
          to="/admin/inventory/expiry-alerts"
          className="rounded-xl bg-danger/10 hover:bg-danger text-danger hover:text-white px-4 py-2.5 text-xs font-semibold shadow-sm border border-danger/20 flex items-center gap-1.5 transition-all shrink-0 self-start sm:self-center"
        >
          <Bell className="h-4 w-4" /> View Expiry Priority (Heap)
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'stock', name: 'Current Stock levels', icon: Boxes },
          { id: 'low', name: 'Low Stock Safety Alerts', icon: AlertTriangle },
          { id: 'movements', name: 'Stock Movement Audits', icon: ArrowDownUp }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all ${activeTab === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
            >
              <Icon className="h-4 w-4" />
              {tab.name}
            </button>
          );
        })}
      </div>

      {/* Table grids */}
      {activeTab === 'stock' && (
        <DataTable
          columns={stockColumns}
          data={stockList}
          isLoading={isLoading}
          searchPlaceholder="Search stock item..."
          searchKey="medicine_name"
        />
      )}

      {activeTab === 'low' && (
        <DataTable
          columns={lowColumns}
          data={lowStockList}
          isLoading={isLoading}
          emptyMessage="No items are currently below safety thresholds."
          searchPlaceholder="Search low stock item..."
          searchKey="medicine_name"
        />
      )}

      {activeTab === 'movements' && (
        <DataTable
          columns={movementColumns}
          data={movementsList}
          isLoading={isLoading}
          emptyMessage="No inventory transaction records found."
          searchPlaceholder="Search audit by medicine..."
          searchKey="medicine_name"
        />
      )}
    </div>
  );
};

export default InventoryPage;
