import React, { useState, useEffect } from 'react';
import { Gift, Award, ShieldAlert, AwardIcon, Search } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import useToast from '../../hooks/useToast.js';
import offerService from '../../services/offerService.js';
import medicineService from '../../services/medicineService.js';
import apiService from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';

export const OffersModal = ({ isOpen, onClose, orderId, customerId, onSuccess }) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('automatic');
  const [isLoading, setIsLoading] = useState(true);

  // Data states
  const [customerKPIs, setCustomerKPIs] = useState(null);
  const [medicinesList, setMedicinesList] = useState([]);
  const [configsList, setConfigsList] = useState([]);
  const [orderItems, setOrderItems] = useState([]);
  const [appliedOffers, setAppliedOffers] = useState([]);

  // Form states
  const [selectedOfferProduct, setSelectedOfferProduct] = useState('');
  const [offerQty, setOfferQty] = useState(1);
  const [offerManualType, setOfferManualType] = useState('Complimentary Product');
  const [offerReason, setOfferReason] = useState('Loyal Customer');
  const [offerNotes, setOfferNotes] = useState('');
  const [searchMedicineQuery, setSearchMedicineQuery] = useState('');
  const [selectedMedStock, setSelectedMedStock] = useState(null);
  const [isApplyingOffer, setIsApplyingOffer] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const getMedName = (id) => {
    return medicinesList.find(m => String(m.medicine_id) === String(id))?.medicine_name || 'N/A';
  };

  const loadModalData = async () => {
    try {
      setIsLoading(true);
      // 1. Fetch customer KPIs
      if (customerId) {
        const kpis = await offerService.getCustomerKPIs(customerId);
        setCustomerKPIs(kpis);
      }

      // 2. Fetch medicines list
      const meds = await medicineService.getAll();
      setMedicinesList(meds);

      // 3. Fetch configurations
      const configs = await offerService.getConfig();
      setConfigsList(configs.filter(c => c.status === 'ACTIVE'));

      // 4. Fetch order details to see items and applied offers
      if (orderId) {
        const res = await apiService.get(`/orders/${orderId}`);
        setOrderItems(res.data.items || []);
        
        if (res.data.order && res.data.order.status === 'NEW') {
          setAppliedOffers(res.data.offers || []);
        } else {
          const compItems = (res.data.items || []).filter(item => item.is_complimentary === 1);
          setAppliedOffers(compItems);
        }
      }
    } catch (e) {
      showToast('Failed to load offers modal data.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadModalData();
    }
  }, [isOpen, orderId, customerId]);

  // Fetch stock status dynamically when selected medicine changes
  useEffect(() => {
    const fetchStock = async () => {
      if (!selectedOfferProduct) {
        setSelectedMedStock(null);
        return;
      }
      try {
        const stock = await offerService.getMedicineStockStatus(selectedOfferProduct);
        setSelectedMedStock(stock);
      } catch (err) {
        console.error('Failed to fetch stock status', err);
      }
    };
    fetchStock();
  }, [selectedOfferProduct]);

  // Auto-detection rules processing
  const detectEligibleOffers = () => {
    if (!orderItems || orderItems.length === 0) return [];
    const eligible = [];
    for (const config of configsList) {
      // Check if already applied (matching medicine_id and offer_config_id or rule match)
      const alreadyApplied = appliedOffers.some(o => o.medicine_id === config.free_medicine_id);
      if (alreadyApplied) continue;

      if (config.rule_type === 'BUY_X_GET_Y_FREE') {
        const buyItem = orderItems.find(item => 
          item.medicine_id === config.buy_medicine_id && item.quantity >= config.buy_qty
        );
        if (buyItem) {
          eligible.push(config);
        }
      } else if (config.rule_type === 'SPEND_X_GET_Y_FREE') {
        const totalSpend = orderItems
          .filter(item => item.is_complimentary !== 1)
          .reduce((sum, item) => sum + parseFloat(item.subtotal || 0), 0);
        if (totalSpend >= parseFloat(config.spend_amount)) {
          eligible.push(config);
        }
      }
    }
    return eligible;
  };

  const eligibleOffers = detectEligibleOffers();

  const handleApplyAutomaticOffer = async (config) => {
    try {
      setIsApplyingOffer(true);
      await offerService.applyOffer({
        orderId,
        offerConfigId: config.offer_config_id,
        medicineId: config.free_medicine_id,
        quantity: config.free_qty,
        reason: `Rule Promo: ${config.title}`,
        notes: 'Automatically matched promotional campaign.'
      });
      showToast('Automatic offer applied successfully.', 'success');
      onSuccess();
      loadModalData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to apply automatic offer.', 'error');
    } finally {
      setIsApplyingOffer(false);
    }
  };

  const handleApplyManualOffer = async (e) => {
    e.preventDefault();

    if (!selectedOfferProduct) {
      showToast('Please select a medicine.', 'error');
      return;
    }
    if (!offerReason) {
      showToast('Reason is mandatory.', 'error');
      return;
    }

    const selectedMed = medicinesList.find(m => String(m.medicine_id) === String(selectedOfferProduct));
    if (!selectedMed) {
      showToast('Medicine does not exist.', 'error');
      return;
    }

    if (offerReason === 'Other' && !offerNotes.trim()) {
      showToast('Please enter custom reasoning in Notes.', 'error');
      return;
    }

    // Validation: Quantity cannot exceed available stock
    const packSize = selectedMed.pack_size || 20;
    const stripsNeeded = offerQty * packSize;
    if (selectedMedStock && stripsNeeded > selectedMedStock.availableStock) {
      showToast(`Quantity exceeds available stock (${selectedMedStock.availableStock} strips available).`, 'error');
      return;
    }

    if (!window.confirm(editingOfferId ? 'Update this complimentary offer?' : 'Apply this manual complimentary offer to the order?')) {
      return;
    }

    try {
      setIsApplyingOffer(true);
      if (editingOfferId) {
        await offerService.removeAppliedOffer(editingOfferId);
      }
      const reasonText = offerReason === 'Other' ? `Other: ${offerNotes}` : offerReason;
      await offerService.applyOffer({
        orderId,
        offerConfigId: null,
        medicineId: selectedOfferProduct,
        quantity: offerQty,
        reason: reasonText,
        notes: offerNotes
      });
      showToast(editingOfferId ? 'Complimentary offer updated successfully.' : 'Complimentary offer applied successfully.', 'success');
      
      // Reset form
      setSelectedOfferProduct('');
      setOfferQty(1);
      setOfferReason('Loyal Customer');
      setOfferNotes('');
      setSearchMedicineQuery('');
      setEditingOfferId(null);
      
      onSuccess();
      loadModalData();
      loadAppliedOffers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save offer.', 'error');
    } finally {
      setIsApplyingOffer(false);
    }
  };

  const handleEditOffer = (off) => {
    setSelectedOfferProduct(String(off.medicine_id));
    const med = medicinesList.find(m => m.medicine_id === off.medicine_id);
    setSearchMedicineQuery(med ? med.medicine_name : '');
    setOfferQty(off.quantity);
    
    if (off.reason && off.reason.startsWith('Other: ')) {
      setOfferReason('Other');
      setOfferNotes(off.reason.replace('Other: ', ''));
    } else {
      setOfferReason(off.reason || 'Loyal Customer');
      setOfferNotes(off.notes || '');
    }
    
    setEditingOfferId(off.order_offer_id);
    setActiveTab('manual');
    showToast('Loaded offer details to form for editing.', 'info');
  };

  const handleRemoveOffer = async (orderItemId) => {
    if (!window.confirm('Are you sure you want to remove this complimentary item?')) {
      return;
    }
    try {
      // Find the applied item in orderItems and fetch backend logs or call API
      // Since applied complimentary items are stored as is_complimentary = 1 in order_items,
      // wait, the delete endpoint is: DELETE /api/offers/remove/:offerId
      // Let's call it! But wait, how do we find the order_offer_id?
      // Let's query backend applied offers list or delete by order_item_id or from database.
      // Wait! We can fetch the applied offers list from GET /api/offers to find the order_offer_id,
      // OR we can write a database procedure that deletes by order_item_id or we can handle it inside orderController.js!
      // Wait, in offerController.js, we defined:
      // DELETE /api/offers/remove/:offerId -> deletes by order_offer_id.
      // Wait! When the user applies an offer, it inserts into order_offers table, and on acceptOrder it also inserts into order_items.
      // Wait! In order acceptOrder (before final approval, order is in status 'NEW'), the complimentary items are inside order_offers table!
      // Wait, let's verify if they are inside `order_offers` table.
      // Yes! In `OrderDetailsPage.jsx`, we query `offersList` by calling a service or from order details!
      // Let's find how we fetch `offersList` in `OrderDetailsPage.jsx`.
      // Let's search `OrderDetailsPage.jsx` for `offersList` load.
      // In step 105, we saw: `await offerService.removeAppliedOffer(offerId)`.
      // Let's see: where does the `offersList` come from?
      // Let's query the applied offers for this order!
      // Let's check `apiService.get('/orders/' + orderId)` response. In `getOrderById` endpoint inside `orderController.js`, does it return the applied offers list?
      // Yes! `res.data.offers` contains the list of applied offers from the `order_offers` table!
      // Let's fetch `offers` from `res.data.offers` inside `loadModalData`!
      const res = await apiService.get(`/orders/${orderId}`);
      const offersFromOrder = res.data.offers || [];
      // Let's map it!
      setAppliedOffers(offersFromOrder);
    } catch (e) {
      console.error(e);
    }
  };

  const loadAppliedOffers = async () => {
    try {
      const res = await apiService.get(`/orders/${orderId}`);
      if (res.data.order && res.data.order.status === 'NEW') {
        setAppliedOffers(res.data.offers || []);
      } else {
        const compItems = (res.data.items || []).filter(item => item.is_complimentary === 1);
        setAppliedOffers(compItems);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (isOpen && orderId) {
      loadAppliedOffers();
    }
  }, [isOpen, orderId]);

  const handleRemoveOfferDirect = async (offerId) => {
    if (!window.confirm('Are you sure you want to remove this applied offer?')) return;
    try {
      await offerService.removeAppliedOffer(offerId);
      showToast('Offer removed successfully.', 'success');
      onSuccess();
      loadAppliedOffers();
    } catch (e) {
      showToast('Failed to remove offer.', 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Offers Management"
      size="lg"
    >
      <div className="space-y-6 text-xs text-slate-600 font-semibold max-h-[80vh] overflow-y-auto pr-1 animate-fadein">
        
        {/* Customer Information Card */}
        {customerKPIs && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 shadow-sm">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Award className="h-4.5 w-4.5 text-brand-accent" /> Customer Information Card
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[11px]">
              <div>
                <span className="text-slate-400 block mb-0.5">Customer Since</span>
                <span className="font-bold text-slate-800">{formatDate(customerKPIs.customerSince).split(',')[0]}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Lifetime Purchase</span>
                <span className="font-bold text-slate-800">{formatCurrency(customerKPIs.lifetimePurchase)}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Total Orders</span>
                <span className="font-bold text-slate-800">{customerKPIs.totalOrders} Completed</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Outstanding Balance</span>
                <span className="font-bold text-danger">{formatCurrency(customerKPIs.outstandingAmount)}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Credit Limit</span>
                <span className="font-bold text-slate-800">{formatCurrency(customerKPIs.creditLimit)}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Payment Rating</span>
                <span className="text-amber-500 font-bold">
                  {'★'.repeat(Math.min(5, customerKPIs.paymentRating || 5))}
                  {'☆'.repeat(Math.max(0, 5 - (customerKPIs.paymentRating || 5)))}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Last Purchase</span>
                <span className="font-bold text-slate-800">
                  {customerKPIs.lastPurchaseDate ? formatDate(customerKPIs.lastPurchaseDate).split(',')[0] : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Previous Offers</span>
                <span className="font-bold text-emerald-700">{customerKPIs.previousOffersReceived} Complimentary Items</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab Selection Header */}
        <div className="flex border-b border-slate-200 mb-4">
          <button
            type="button"
            onClick={() => setActiveTab('automatic')}
            className={`flex-1 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
              activeTab === 'automatic'
                ? 'border-brand-accent text-brand-accent bg-slate-50'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            Automatic Offers
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
              activeTab === 'manual'
                ? 'border-brand-accent text-brand-accent bg-slate-50'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            Manual Offers
          </button>
        </div>

        {/* Automatic Offers Tab View */}
        {activeTab === 'automatic' && (
          <div className="space-y-4">
            {eligibleOffers.length > 0 ? (
              <div className="space-y-3">
                {eligibleOffers.map((config) => (
                  <div key={config.offer_config_id} className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-700 text-lg font-bold">✔</span>
                      <div>
                        <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider">{config.title}</h4>
                        <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                          Award: {config.free_qty} Packs of {getMedName(config.free_medicine_id)} FREE
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApplyAutomaticOffer(config)}
                        disabled={isApplyingOffer}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-xl text-xs shadow-sm transition-all"
                      >
                        {isApplyingOffer ? 'Applying...' : 'Apply'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-slate-400 font-bold text-xs">
                No eligible automatic offers found.
              </div>
            )}
          </div>
        )}

        {/* Manual Offers Tab View */}
        {activeTab === 'manual' && (
          <form onSubmit={handleApplyManualOffer} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Medicine Searchable Dropdown */}
              <div>
                <label className="block text-slate-500 mb-1">Search & Select Medicine</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Type to filter medicines..."
                    value={searchMedicineQuery}
                    onFocus={() => setIsDropdownOpen(true)}
                    onChange={(e) => {
                      setSearchMedicineQuery(e.target.value);
                      setIsDropdownOpen(true);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                  />
                  {isDropdownOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-40 bg-transparent" 
                        onClick={() => setIsDropdownOpen(false)}
                      />
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                        {medicinesList
                          .filter(m => m.medicine_name.toLowerCase().includes(searchMedicineQuery.toLowerCase()))
                          .map(m => (
                            <button
                              key={m.medicine_id}
                              type="button"
                              onClick={() => {
                                setSelectedOfferProduct(String(m.medicine_id));
                                setSearchMedicineQuery(m.medicine_name);
                                setIsDropdownOpen(false);
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-slate-50 text-[11px] font-semibold text-slate-700 relative z-50"
                            >
                              {m.medicine_name} (Stock: {m.total_stock} Strips)
                            </button>
                          ))
                        }
                        {medicinesList.filter(m => m.medicine_name.toLowerCase().includes(searchMedicineQuery.toLowerCase())).length === 0 && (
                          <div className="p-3 text-center text-slate-400 text-[11px]">No medicines found.</div>
                        )}
                      </div>
                    </>
                  )}
                  {selectedOfferProduct && (
                    <p className="text-[10px] text-brand-accent font-bold mt-1">
                      Selected: {medicinesList.find(m => String(m.medicine_id) === String(selectedOfferProduct))?.medicine_name}
                    </p>
                  )}
                </div>
              </div>

              {/* Quantity */}
              <div>
                <label className="block text-slate-500 mb-1">Quantity (Packs)</label>
                <input
                  type="number"
                  min="1"
                  value={offerQty}
                  onChange={(e) => setOfferQty(parseInt(e.target.value) || 1)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Reason Dropdown */}
              <div>
                <label className="block text-slate-500 mb-1">Reason</label>
                <select
                  value={offerReason}
                  onChange={(e) => setOfferReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                  required
                >
                  <option value="Loyal Customer">Loyal Customer</option>
                  <option value="Premium Customer">Premium Customer</option>
                  <option value="Relationship Maintenance">Relationship Maintenance</option>
                  <option value="Festival Gift">Festival Gift</option>
                  <option value="Owner Special">Owner Special</option>
                  <option value="Bulk Purchase">Bulk Purchase</option>
                  <option value="Complaint Resolution">Complaint Resolution</option>
                  <option value="Marketing Promotion">Marketing Promotion</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Notes Field (shown only if 'Other' is selected) */}
              {offerReason === 'Other' && (
                <div>
                  <label className="block text-slate-500 mb-1">Notes (Optional)</label>
                  <textarea
                    value={offerNotes}
                    onChange={(e) => setOfferNotes(e.target.value)}
                    placeholder="Provide internal reasoning details..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium h-20"
                  ></textarea>
                </div>
              )}
            </div>

            {/* Stock Availability Section */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Stock Availability (Strips)</h5>
              {selectedMedStock ? (
                <div className="grid grid-cols-2 gap-4 text-center text-xs">
                  <div className="bg-white border border-slate-150 rounded-lg p-3">
                    <span className="text-slate-400 block text-[10px] mb-0.5 font-bold">Current Stock</span>
                    <strong className="text-slate-800 font-bold text-sm">{selectedMedStock.currentStock}</strong>
                  </div>
                  <div className="bg-white border border-slate-150 rounded-lg p-3">
                    <span className="text-slate-400 block text-[10px] mb-0.5 font-bold">Available Stock</span>
                    <strong className="text-emerald-700 font-bold text-sm">{selectedMedStock.availableStock}</strong>
                  </div>
                </div>
              ) : (
                <p className="text-slate-400 italic text-[11px]">Please select a medicine to view stock status.</p>
              )}
            </div>

            {/* Estimated Cost Section */}
            {(() => {
              const selectedMedObj = medicinesList.find(m => String(m.medicine_id) === String(selectedOfferProduct));
              if (!selectedMedObj) return null;
              const purchaseCostVal = parseFloat(selectedMedObj.purchase_price || 0.00);
              const estimatedCost = purchaseCostVal * offerQty;
              return (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-bold">Estimated Cost Value:</span>
                  <strong className="text-brand-accent font-bold text-sm">{formatCurrency(estimatedCost)}</strong>
                </div>
              );
            })()}

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-slate-500 hover:underline"
              >
                Cancel
              </button>
              <Button
                type="submit"
                isLoading={isApplyingOffer}
                className="px-5 text-xs py-3 bg-brand-accent hover:bg-brand-accent/90 text-white rounded-xl"
              >
                {editingOfferId ? 'Update Offer' : 'Apply Offer'}
              </Button>
            </div>
          </form>
        )}

        {/* Applied Complimentary Products List */}
        {appliedOffers.length > 0 && (
          <div className="border-t border-slate-200 pt-4 mt-6">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Applied Complimentary Products</h4>
            <div className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
              {appliedOffers.map((off) => (
                <div key={off.order_offer_id || off.order_item_id} className="flex justify-between items-center py-2.5">
                  <div>
                    <span className="font-bold text-slate-800">Medicine: {off.medicine_name || getMedName(off.medicine_id)}</span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">Quantity: {off.quantity} Packs • Reason: {off.reason || off.offer_reason}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleEditOffer(off)}
                      className="text-brand-accent hover:underline text-[10px] font-bold border border-brand-accent/20 px-2 py-0.5 rounded bg-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveOfferDirect(off.order_offer_id)}
                      className="text-danger hover:underline text-[10px] font-bold border border-danger/20 px-2 py-0.5 rounded bg-white"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </Modal>
  );
};

export default OffersModal;
