import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Plus, Eye, Edit, Trash2, PlusCircle } from 'lucide-react';
import medicineService from '../../services/medicineService.js';
import DataTable from '../../components/ui/DataTable.jsx';
import SearchBar from '../../components/ui/SearchBar.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';

export const MedicinesPage = () => {
  const navigate = useNavigate();
  const [medicines, setMedicines] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState(null);

  const fetchMedicines = async () => {
    try {
      setIsLoading(true);
      const data = await medicineService.getAll();
      setMedicines(data);
    } catch (e) {
      console.error("Failed to load medicines", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, []);

  const handleDeleteTrigger = (id) => {
    setSelectedMedId(id);
    setDeleteOpen(true);
  };

  const handleDeactivateMedicine = async () => {
    if (!selectedMedId) return;
    try {
      await medicineService.delete(selectedMedId);
      fetchMedicines(); // Reload list
    } catch (e) {
      console.error("Failed to deactivate medicine", e);
    }
  };

  const handleTrieSelect = (medicine) => {
    navigate(`/admin/medicines/${medicine.medicine_id}`);
  };

  const columns = [
    { header: 'Medicine ID', accessor: 'medicine_id', cell: (row) => <span className="font-bold">#MED-{row.medicine_id}</span> },
    { header: 'Medicine Name', accessor: 'medicine_name', cell: (row) => (
      <div>
        <span className="font-semibold text-slate-800">{row.medicine_name}</span>
        <span className="block text-[10px] text-slate-400 font-mono">{row.brand_name} • {row.manufacturer}</span>
      </div>
    ) },
    { header: 'Category', accessor: 'category', cell: (row) => <span className="text-xs text-slate-500">{row.category}</span> },
    { header: 'Wholesale Price', accessor: 'wholesale_price', cell: (row) => <span className="font-semibold text-brand-accent">{formatCurrency(row.wholesale_price)}</span> },
    { header: 'Min Order Qty', accessor: 'minimum_order_quantity', cell: (row) => <span className="font-semibold text-slate-500">{row.minimum_order_quantity} Packs</span> },
    { header: 'Warehouse Stock', accessor: 'total_stock', cell: (row) => <span className={`font-bold ${row.total_stock <= row.minimum_stock_level ? 'text-danger' : 'text-slate-700'}`}>{row.total_stock} Packs</span> },
    { header: 'Status', accessor: 'status', cell: (row) => <StatusBadge status={row.status} /> },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button 
            onClick={() => navigate(`/admin/medicines/${row.medicine_id}`)}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-500 hover:text-brand-blue"
            title="View Stock Batches"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button 
            onClick={() => navigate(`/admin/medicines/${row.medicine_id}/edit`)}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-500 hover:text-brand-accent"
            title="Edit Details"
          >
            <Edit className="h-4 w-4" />
          </button>
          <button 
            onClick={() => handleDeleteTrigger(row.medicine_id)}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-danger"
            title="Deactivate Medicine"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) 
    }
  ];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Medicines Directory</h1>
          <p className="text-xs text-slate-500">Configure base product catalog list, HSN parameters, and wholesale rates.</p>
        </div>
        <Link
          to="/admin/medicines/add"
          className="rounded-xl bg-brand-accent px-4 py-2.5 text-xs font-semibold text-white shadow hover:bg-brand-accent/90 flex items-center gap-1.5 transition-all"
        >
          <Plus className="h-4 w-4" /> Add Medicine
        </Link>
      </div>

      {/* Autocomplete prefix search */}
      <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm max-w-xl">
        <label className="block text-xs font-semibold text-slate-500 mb-1">Autocomplete Suggest Search (Trie)</label>
        <SearchBar onSelectMedicine={handleTrieSelect} placeholder="Type medicine prefix e.g. nov..." />
      </div>

      {/* Data Grid list */}
      <DataTable
        columns={columns}
        data={medicines}
        isLoading={isLoading}
        emptyMessage="No medicines found. Click 'Add Medicine' to record first product."
        searchPlaceholder="Filter by name..."
        searchKey="medicine_name"
      />

      {/* Confirm deactivation dialog */}
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeactivateMedicine}
        title="Deactivate Medicine"
        message="Are you sure you want to deactivate this product? This will soft-delete the item. Existing orders linking to it will not be broken."
        confirmText="Deactivate"
        variant="danger"
      />
    </div>
  );
};

export default MedicinesPage;
