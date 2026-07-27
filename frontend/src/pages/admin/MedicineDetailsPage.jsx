import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Calendar, ShieldCheck, PlusCircle } from 'lucide-react';
import medicineService from '../../services/medicineService.js';
import inventoryService from '../../services/inventoryService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateOnly } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';

export const MedicineDetailsPage = () => {
  const { id } = useParams();
  const [medicine, setMedicine] = useState(null);
  const [batches, setBatches] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Add Batch Form State
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchForm, setBatchForm] = useState({
    batchNumber: '',
    quantity: '',
    manufacturingDate: '',
    expiryDate: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    purchasePrice: ''
  });
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
  const [batchError, setBatchError] = useState('');

  // Deactivate Batch Dialog State
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState(null);

  const fetchMedicineDetails = async () => {
    try {
      setIsLoading(true);
      const data = await medicineService.getById(id);
      setMedicine(data);
      setBatches(data.batches || []);
    } catch (e) {
      console.error("Failed to load details", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicineDetails();
  }, [id]);

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setBatchError('');
    setIsSubmittingBatch(true);

    try {
      const payload = {
        medicineId: parseInt(id),
        batchNumber: batchForm.batchNumber,
        quantity: parseInt(batchForm.quantity),
        manufacturingDate: batchForm.manufacturingDate,
        expiryDate: batchForm.expiryDate,
        purchaseDate: batchForm.purchaseDate,
        purchasePrice: parseFloat(batchForm.purchasePrice)
      };

      await inventoryService.addBatch(payload);
      
      // Reset Form & reload
      setBatchForm({
        batchNumber: '',
        quantity: '',
        manufacturingDate: '',
        expiryDate: '',
        purchaseDate: new Date().toISOString().slice(0, 10),
        purchasePrice: ''
      });
      setBatchModalOpen(false);
      fetchMedicineDetails();
    } catch (err) {
      console.error("Batch add failed", err);
      const msg = err.response?.data?.message || 'Failed to record batch. Check parameters.';
      setBatchError(msg);
    } finally {
      setIsSubmittingBatch(false);
    }
  };

  const handleDeactivateTrigger = (batchId) => {
    setSelectedBatchId(batchId);
    setDeactivateOpen(true);
  };

  const handleDeactivateBatch = async () => {
    if (!selectedBatchId) return;
    try {
      await inventoryService.deactivateBatch(selectedBatchId);
      fetchMedicineDetails(); // Reload
    } catch (e) {
      console.error("Deactivation failed", e);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4 bg-white border border-slate-200 rounded-xl p-8">
        <p className="text-sm font-semibold text-slate-500">Medicine details not found.</p>
        <Link to="/admin/medicines" className="text-xs text-brand-accent font-semibold hover:underline">Back to medicines</Link>
      </div>
    );
  }

  // Margin calculation
  const profitMargin = medicine.wholesale_price - medicine.purchase_price;
  const marginPercent = ((profitMargin / medicine.purchase_price) * 100).toFixed(1);

  return (
    <div className="space-y-6 animate-slideup">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            to="/admin/medicines" 
            className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 text-slate-500 hover:text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">{medicine.medicine_name}</h1>
            <p className="text-xs text-slate-500">Inventory profiles, margins, and batch timelines.</p>
          </div>
        </div>

        <button
          onClick={() => setBatchModalOpen(true)}
          className="rounded-xl bg-brand-accent px-4 py-2.5 text-xs font-semibold text-white shadow hover:bg-brand-accent/90 flex items-center gap-1.5 transition-all"
        >
          <Plus className="h-4 w-4" /> Add Stock Batch
        </button>
      </div>

      {/* Specifications details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Info Left */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Medicine Specifications</h3>
            
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-xs">
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Brand Name</span>
                <span className="font-bold text-slate-700">{medicine.brand_name}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Manufacturer</span>
                <span className="font-bold text-slate-700">{medicine.manufacturer}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Category</span>
                <span className="font-bold text-slate-700">{medicine.category}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Strength / Pack Type</span>
                <span className="font-bold text-slate-700">{medicine.strength} ({medicine.pack_type})</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 font-semibold block mb-0.5">Chemical Composition</span>
                <span className="font-semibold text-slate-700 leading-normal">{medicine.composition}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">HSN Code / GST</span>
                <span className="font-bold text-slate-700">{medicine.hsn_code} (GST: {medicine.gst_percentage}%)</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Status Badge</span>
                <StatusBadge status={medicine.status} />
              </div>
            </div>
          </div>
        </div>

        {/* Pricing & Margins Right */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Financial Analytics</h3>
          
          <div className="space-y-4 text-xs font-semibold text-slate-500">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <span>Purchase Price (Cost)</span>
              <span className="font-bold text-slate-700">{formatCurrency(medicine.purchase_price)}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <span>Wholesale Price (Sell)</span>
              <span className="font-bold text-brand-accent">{formatCurrency(medicine.wholesale_price)}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <span>Profit Margin (Per Pack)</span>
              <span className="font-bold text-success">{formatCurrency(profitMargin)} ({marginPercent}%)</span>
            </div>
            <div className="flex justify-between items-center pt-2">
              <span>Minimum order quantity</span>
              <span className="font-bold text-slate-700">{medicine.minimum_order_quantity} Packs</span>
            </div>
            <div className="flex justify-between items-center pb-2">
              <span>Minimum safety stock limit</span>
              <span className="font-bold text-slate-700">{medicine.minimum_stock_level} Packs</span>
            </div>
            <div className="bg-brand-light p-3 rounded-xl flex items-center justify-between border border-slate-200">
              <span className="text-xs font-bold text-slate-600">Total Warehouse Stock:</span>
              <span className="text-lg font-extrabold text-brand-blue">{medicine.total_stock} Packs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Batches Table */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-800">Active Stock Batches</h3>
        
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Batch Number</th>
                <th className="px-6 py-4">Current Qty</th>
                <th className="px-6 py-4">Reserved Qty</th>
                <th className="px-6 py-4">Purchase Price</th>
                <th className="px-6 py-4">Mfg Date</th>
                <th className="px-6 py-4">Expiry Date</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {batches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-xs text-slate-400">
                    No active batches found. Click "Add Stock Batch" to record inventory.
                  </td>
                </tr>
              ) : (
                batches.map((batch) => {
                  const isExpiringSoon = new Date(batch.expiry_date) - new Date() < 30 * 24 * 60 * 60 * 1000;
                  return (
                    <tr key={batch.batch_id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-mono font-semibold"><span className="bg-slate-100 border border-slate-200 px-2 py-1 rounded">{batch.batch_number}</span></td>
                      <td className="px-6 py-4 font-bold">{batch.quantity} Packs</td>
                      <td className="px-6 py-4 font-semibold text-slate-500">{batch.reserved_quantity} Packs</td>
                      <td className="px-6 py-4 font-medium text-slate-600">{formatCurrency(batch.purchase_price)}</td>
                      <td className="px-6 py-4 text-xs text-slate-500">{formatDateOnly(batch.manufacturing_date)}</td>
                      <td className={`px-6 py-4 text-xs font-bold ${isExpiringSoon ? 'text-danger' : 'text-slate-500'}`}>{formatDateOnly(batch.expiry_date)}</td>
                      <td className="px-6 py-4"><StatusBadge status={batch.status} /></td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleDeactivateTrigger(batch.batch_id)}
                          className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-danger"
                          title="Deactivate Batch"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Batch Modal */}
      <Modal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={`Add Stock Batch to: ${medicine.medicine_name}`}
        size="md"
      >
        <form onSubmit={handleAddBatch} className="space-y-4 text-xs font-semibold text-slate-600">
          {batchError && (
            <div className="bg-danger/10 border border-danger/20 text-danger p-3 rounded-lg text-xs font-semibold text-center">
              {batchError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-1 text-slate-500">Batch Number</label>
              <input
                type="text"
                required
                placeholder="e.g. DOL-B104"
                value={batchForm.batchNumber}
                onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Quantity (Packs)</label>
              <input
                type="number"
                required
                placeholder="e.g. 100"
                value={batchForm.quantity}
                onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Mfg Date</label>
              <input
                type="date"
                required
                value={batchForm.manufacturingDate}
                onChange={(e) => setBatchForm({ ...batchForm, manufacturingDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Expiry Date</label>
              <input
                type="date"
                required
                value={batchForm.expiryDate}
                onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Purchase Date</label>
              <input
                type="date"
                required
                value={batchForm.purchaseDate}
                onChange={(e) => setBatchForm({ ...batchForm, purchaseDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Purchase Price Per Pack (₹)</label>
              <input
                type="number"
                step="0.01"
                required
                placeholder="e.g. 20.00"
                value={batchForm.purchasePrice}
                onChange={(e) => setBatchForm({ ...batchForm, purchasePrice: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              type="submit"
              variant="navy"
              isLoading={isSubmittingBatch}
              className="px-5 text-xs flex items-center gap-1.5 py-3"
            >
              <PlusCircle className="h-4.5 w-4.5" /> Save Stock Batch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Deactivation Dialog */}
      <ConfirmDialog
        isOpen={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onConfirm={handleDeactivateBatch}
        title="Deactivate Batch"
        message="Are you sure you want to deactivate this stock batch? Deactivating sets quantity to zero and tags the action. Re-allocation is prevented."
        confirmText="Deactivate Batch"
        variant="danger"
      />
    </div>
  );
};

export default MedicineDetailsPage;
