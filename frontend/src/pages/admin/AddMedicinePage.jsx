import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, Sparkles } from 'lucide-react';
import medicineService from '../../services/medicineService.js';
import Button from '../../components/ui/Button.jsx';
import { MEDICINE_CATEGORIES } from '../../utils/constants.js';

export const AddMedicinePage = () => {
  const navigate = useNavigate();
  const { id } = useParams(); // URL parameter for Edit mode
  const isEditMode = !!id;

  const [formData, setFormData] = useState({
    medicineName: '',
    brandName: '',
    manufacturer: '',
    category: 'Analgesic / Antipyretic',
    composition: '',
    strength: '',
    packType: '',
    hsnCode: '',
    gstPercentage: 12.00,
    purchasePrice: '',
    wholesalePrice: '',
    minimumOrderQuantity: 10,
    minimumStockLevel: 50,
    status: 'AVAILABLE',
    packSize: 20,
    unitsPerStrip: 15,
    purchasePriceStrip: '',
    sellingPriceStrip: ''
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // If edit mode, load existing medicine details
  useEffect(() => {
    if (isEditMode) {
      const loadMedicineDetails = async () => {
        try {
          setIsLoading(true);
          const data = await medicineService.getById(id);
          setFormData({
            medicineName: data.medicine_name,
            brandName: data.brand_name,
            manufacturer: data.manufacturer,
            category: data.category,
            composition: data.composition,
            strength: data.strength,
            packType: data.pack_type,
            hsnCode: data.hsn_code,
            gstPercentage: parseFloat(data.gst_percentage),
            purchasePrice: parseFloat(data.purchase_price),
            wholesalePrice: parseFloat(data.wholesale_price),
            minimumOrderQuantity: parseInt(data.minimum_order_quantity),
            minimumStockLevel: parseInt(data.minimum_stock_level),
            status: data.status,
            packSize: parseInt(data.pack_size) || 20,
            unitsPerStrip: parseInt(data.units_per_strip) || 15,
            purchasePriceStrip: parseFloat(data.purchase_price_strip) || 0.00,
            sellingPriceStrip: parseFloat(data.selling_price_strip) || 0.00
          });
        } catch (e) {
          console.error("Failed to load medicine info", e);
          setError("Failed to load medicine details for editing.");
        } finally {
          setIsLoading(false);
        }
      };
      loadMedicineDetails();
    }
  }, [id, isEditMode]);

  // Auto-calculate strip prices when pack size or pack prices change
  useEffect(() => {
    const packSizeNum = parseInt(formData.packSize) || 0;
    if (packSizeNum > 0) {
      const defaultPurPriceStrip = parseFloat((formData.purchasePrice / packSizeNum).toFixed(2)) || 0;
      const defaultSellPriceStrip = parseFloat((formData.wholesalePrice / packSizeNum).toFixed(2)) || 0;
      
      setFormData(prev => ({
        ...prev,
        purchasePriceStrip: prev.purchasePriceStrip !== '' ? prev.purchasePriceStrip : defaultPurPriceStrip,
        sellingPriceStrip: prev.sellingPriceStrip !== '' ? prev.sellingPriceStrip : defaultSellPriceStrip
      }));
    }
  }, [formData.purchasePrice, formData.wholesalePrice, formData.packSize]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isEditMode) {
        await medicineService.update(id, formData);
      } else {
        await medicineService.add(formData);
      }
      navigate('/admin/medicines');
    } catch (err) {
      console.error("Failed to save product details", err);
      const msg = err.response?.data?.message || 'Failed to save medicine details. Verify parameter limits.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-slideup">
      {/* Header bar */}
      <div className="flex items-center gap-3">
        <Link 
          to="/admin/medicines" 
          className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{isEditMode ? 'Edit Medicine specifications' : 'Record New Medicine'}</h1>
          <p className="text-xs text-slate-500">Provide wholesale parameters and HSN/GST configurations.</p>
        </div>
      </div>

      {error && (
        <div className="bg-danger/10 border border-danger/25 text-danger p-3 rounded-lg text-xs font-semibold text-center animate-pulse">
          {error}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="grid md:grid-cols-2 gap-4 text-xs font-semibold text-slate-600">
          
          {/* Name */}
          <div>
            <label className="block mb-1 text-slate-500">Medicine Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Paracetamol 650mg"
              value={formData.medicineName}
              onChange={(e) => setFormData({ ...formData, medicineName: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Brand */}
          <div>
            <label className="block mb-1 text-slate-500">Brand Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Dolo 650"
              value={formData.brandName}
              onChange={(e) => setFormData({ ...formData, brandName: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Manufacturer */}
          <div>
            <label className="block mb-1 text-slate-500">Manufacturer</label>
            <input
              type="text"
              required
              placeholder="e.g. Micro Labs Ltd"
              value={formData.manufacturer}
              onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block mb-1 text-slate-500">Category Group</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            >
              {MEDICINE_CATEGORIES.filter(c => c !== 'All').map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Composition */}
          <div className="md:col-span-2">
            <label className="block mb-1 text-slate-500">Active Chemical Composition</label>
            <input
              type="text"
              required
              placeholder="e.g. Paracetamol IP 650mg"
              value={formData.composition}
              onChange={(e) => setFormData({ ...formData, composition: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Strength */}
          <div>
            <label className="block mb-1 text-slate-500">Strength Value</label>
            <input
              type="text"
              required
              placeholder="e.g. 650mg"
              value={formData.strength}
              onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Pack Type */}
          <div>
            <label className="block mb-1 text-slate-500">Pack Type</label>
            <input
              type="text"
              required
              placeholder="e.g. 15 Tablets Strip or 1 Bottle"
              value={formData.packType}
              onChange={(e) => setFormData({ ...formData, packType: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* HSN Code */}
          <div>
            <label className="block mb-1 text-slate-500">HSN Code</label>
            <input
              type="text"
              required
              placeholder="e.g. 30049011"
              value={formData.hsnCode}
              onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* GST */}
          <div>
            <label className="block mb-1 text-slate-500">GST Percentage (%)</label>
            <input
              type="number"
              step="0.01"
              required
              value={formData.gstPercentage}
              onChange={(e) => setFormData({ ...formData, gstPercentage: parseFloat(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Pack Size (Strips per Pack) */}
          <div>
            <label className="block mb-1 text-slate-500">Pack Size (Strips per Pack)</label>
            <input
              type="number"
              required
              min="1"
              value={formData.packSize}
              onChange={(e) => setFormData({ ...formData, packSize: parseInt(e.target.value) || 0 })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Units Per Strip */}
          <div>
            <label className="block mb-1 text-slate-500">Units Per Strip (Tablets/Capsules)</label>
            <input
              type="number"
              required
              min="1"
              value={formData.unitsPerStrip}
              onChange={(e) => setFormData({ ...formData, unitsPerStrip: parseInt(e.target.value) || 0 })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Total Units */}
          <div>
            <label className="block mb-1 text-slate-500">Total Units per Pack (Auto calculated)</label>
            <input
              type="text"
              readOnly
              value={(parseInt(formData.packSize) || 0) * (parseInt(formData.unitsPerStrip) || 0)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs bg-slate-100 font-bold text-slate-700 cursor-not-allowed"
            />
          </div>

          {/* Purchase Price per Strip */}
          <div>
            <label className="block mb-1 text-slate-500">Purchase Price per Strip (₹)</label>
            <input
              type="number"
              step="0.0001"
              required
              value={formData.purchasePriceStrip}
              onChange={(e) => setFormData({ ...formData, purchasePriceStrip: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Selling Price per Strip */}
          <div>
            <label className="block mb-1 text-slate-500">Selling Price per Strip (₹)</label>
            <input
              type="number"
              step="0.0001"
              required
              value={formData.sellingPriceStrip}
              onChange={(e) => setFormData({ ...formData, sellingPriceStrip: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Purchase Price */}
          <div>
            <label className="block mb-1 text-slate-500">Purchase Cost Price (₹)</label>
            <input
              type="number"
              step="0.01"
              required
              value={formData.purchasePrice}
              onChange={(e) => setFormData({ ...formData, purchasePrice: parseFloat(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Wholesale price */}
          <div>
            <label className="block mb-1 text-slate-500">Wholesale Sell Price (₹)</label>
            <input
              type="number"
              step="0.01"
              required
              value={formData.wholesalePrice}
              onChange={(e) => setFormData({ ...formData, wholesalePrice: parseFloat(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* MOQ */}
          <div>
            <label className="block mb-1 text-slate-500">Minimum Order Quantity (MOQ)</label>
            <input
              type="number"
              required
              value={formData.minimumOrderQuantity}
              onChange={(e) => setFormData({ ...formData, minimumOrderQuantity: parseInt(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Minimum Stock */}
          <div>
            <label className="block mb-1 text-slate-500">Minimum Stock Level Threshold</label>
            <input
              type="number"
              required
              value={formData.minimumStockLevel}
              onChange={(e) => setFormData({ ...formData, minimumStockLevel: parseInt(e.target.value) })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>

          {/* Status (Edit mode only) */}
          {isEditMode && (
            <div>
              <label className="block mb-1 text-slate-500">Medicine Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              >
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="LOW STOCK">LOW STOCK</option>
                <option value="OUT OF STOCK">OUT OF STOCK</option>
                <option value="INACTIVE">INACTIVE (DEACTIVATED)</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Link
            to="/admin/medicines"
            className="text-xs font-semibold text-slate-500 hover:underline"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            variant="navy"
            isLoading={isLoading}
            className="px-5 text-xs flex items-center gap-1.5 py-3"
          >
            <Save className="h-4 w-4" /> Save Specifications
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AddMedicinePage;
