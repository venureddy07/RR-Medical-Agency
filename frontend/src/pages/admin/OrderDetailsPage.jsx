import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, X, ShieldAlert, Truck, Package, Play, CheckCircle, Gift, Award } from 'lucide-react';
import orderService from '../../services/orderService.js';
import deliveryService from '../../services/deliveryService.js';
import staffService from '../../services/staffService.js';
import offerService from '../../services/offerService.js';
import medicineService from '../../services/medicineService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Button from '../../components/ui/Button.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import Modal from '../../components/ui/Modal.jsx';
import useToast from '../../hooks/useToast.js';
import useAuth from '../../hooks/useAuth.js';

export const OrderDetailsPage = ({ orderId, onClose }) => {
  const { id: routeId } = useParams();
  const id = orderId || routeId;
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Modals & dialogues
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [priorityLevel, setPriorityLevel] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  // Delivery Assignment State
  const [assignDeliveryOpen, setAssignDeliveryOpen] = useState(false);
  const [deliveryManagers, setDeliveryManagers] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliveryPriority, setDeliveryPriority] = useState('NORMAL');
  const [isAssigning, setIsAssigning] = useState(false);

  // Offers State Variables
  const [offersList, setOffersList] = useState([]);
  const [configsList, setConfigsList] = useState([]);
  const [medicinesList, setMedicinesList] = useState([]);
  const [customerKPIs, setCustomerKPIs] = useState(null);
  const [detectedOffer, setDetectedOffer] = useState(null);
  const [ignoreDetected, setIgnoreDetected] = useState(false);
  const [offersModalOpen, setOffersModalOpen] = useState(false);
  
  // Offers Form State Variables
  const [selectedOfferProduct, setSelectedOfferProduct] = useState('');
  const [offerQty, setOfferQty] = useState(1);
  const [offerType, setOfferType] = useState('MANUAL');
  const [offerReason, setOfferReason] = useState('Loyal Customer');
  const [offerNotes, setOfferNotes] = useState('');
  const [isApplyingOffer, setIsApplyingOffer] = useState(false);
  const [offersActiveTab, setOffersActiveTab] = useState('automatic');
  const [searchMedicineQuery, setSearchMedicineQuery] = useState('');
  const [selectedMedStock, setSelectedMedStock] = useState(null);
  const [offerManualType, setOfferManualType] = useState('Complimentary Product');

  useEffect(() => {
    const fetchStockStatus = async () => {
      if (!selectedOfferProduct) {
        setSelectedMedStock(null);
        return;
      }
      try {
        const res = await offerService.getMedicineStockStatus(selectedOfferProduct);
        setSelectedMedStock(res);
      } catch (err) {
        console.error("Failed to load stock details", err);
      }
    };
    fetchStockStatus();
  }, [selectedOfferProduct]);

  const handleOpenDeliveryAssignment = async () => {
    try {
      const staffList = await staffService.getAll();
      const dms = staffList.filter(s => s.staff_role === 'DELIVERY_MANAGER' && s.status === 'ACTIVE');
      setDeliveryManagers(dms);
      setAssignDeliveryOpen(true);
    } catch (e) {
      alert("Failed to load delivery managers list.");
    }
  };

  const handleSaveDeliveryAssignment = async (e) => {
    e.preventDefault();
    if (!selectedStaffId) {
      alert("Please select a Delivery Manager.");
      return;
    }
    setIsAssigning(true);
    try {
      await deliveryService.assign(
        data.delivery.delivery_id,
        parseInt(selectedStaffId),
        deliveryNotes,
        deliveryPriority
      );
      setAssignDeliveryOpen(false);
      await fetchOrderDetails();
      alert("Delivery successfully assigned.");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to assign delivery.");
    } finally {
      setIsAssigning(false);
    }
  };

  // Discount states
  const [discountPct, setDiscountPct] = useState(0);
  const [discountPctInput, setDiscountPctInput] = useState('0');

  const canApprove = ['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'].includes(user?.role);

  // Status transitions state
  const [statusOpen, setStatusOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('');
  const [statusNotes, setStatusNotes] = useState('');

  const fetchOrderDetails = async () => {
    try {
      setIsLoading(true);
      const res = await orderService.getById(id);
      setData(res);
      setPriorityLevel(res.order.priority);
      const pct = parseFloat(res.order.discount_percentage) || 0;
      setDiscountPct(pct);
      setDiscountPctInput(String(pct));
      setOffersList(res.offers || []);

      if (res.order.status === 'NEW') {
        // Load medicines list
        const medsData = await medicineService.getAll();
        setMedicinesList(medsData.filter(m => m.status === 'ACTIVE'));

        // Load customer KPIs
        const kpis = await offerService.getCustomerKPIs(res.order.customer_id);
        setCustomerKPIs(kpis);

        // Load configs
        const configs = await offerService.getConfig();
        setConfigsList(configs.filter(c => c.is_active === 1));

        // Auto-detection rules processing
        let matched = null;
        for (const config of configs.filter(c => c.is_active === 1)) {
          // Check if already applied
          const alreadyApplied = (res.offers || []).some(o => o.offer_config_id === config.offer_config_id);
          if (alreadyApplied) continue;

          if (config.rule_type === 'BUY_X_GET_Y_FREE') {
            const matchedItem = res.items.find(item => item.medicine_id === config.buy_medicine_id && item.quantity >= config.buy_qty);
            if (matchedItem) {
              matched = config;
              break;
            }
          } else if (config.rule_type === 'SPEND_X_GET_Y_FREE') {
            if (parseFloat(res.order.subtotal) >= parseFloat(config.spend_amount)) {
              matched = config;
              break;
            }
          }
        }
        setDetectedOffer(matched);
      }
    } catch (e) {
      console.error("Failed to load details for order", id, e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetails();
  }, [id]);

  const recalculatedTotals = React.useMemo(() => {
    if (!data || !data.order || !data.items) return null;
    
    let subtotal = 0;
    let gstAmount = 0;
    
    for (const item of data.items) {
      const qty = parseInt(item.quantity) || 0;
      const price = parseFloat(item.unit_price) || 0;
      const itemSubtotal = qty * price;
      subtotal += itemSubtotal;
      
      const itemDiscount = itemSubtotal * (discountPct / 100);
      const itemTaxable = itemSubtotal - itemDiscount;
      const gstPct = parseFloat(item.gst_percentage) || 0;
      const itemGst = itemTaxable * (gstPct / 100);
      gstAmount += itemGst;
    }
    
    const discountAmount = subtotal * (discountPct / 100);
    const deliveryCharges = 0; // free delivery
    const totalAmount = (subtotal - discountAmount) + gstAmount + deliveryCharges;
    
    return {
      subtotal,
      discountPct,
      discountAmount,
      gstAmount,
      deliveryCharges,
      totalAmount
    };
  }, [data, discountPct]);

  const handleAcceptOrder = async () => {
    setErrorMsg('');
    const numeric = parseFloat(discountPctInput || 0);
    if (isNaN(numeric) || numeric < 0 || numeric > 100) {
      showToast('Discount must be a number between 0% and 100%', 'error');
      return;
    }
    setActionLoading(true);
    try {
      await orderService.accept(id, priorityLevel, discountPct);
      showToast('Order approved and stock allocated successfully!', 'success');
      setAcceptOpen(false);
      fetchOrderDetails();
      if (onClose) onClose();
    } catch (err) {
      console.error("Accept failed", err);
      const msg = err.response?.data?.message || 'Failed to accept order. Stock levels may be insufficient.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectOrder = async () => {
    setActionLoading(true);
    try {
      await orderService.updateStatus(id, 'REJECTED', 'Order rejected during admin verification.');
      showToast('Order status updated to REJECTED.', 'warning');
      setRejectOpen(false);
      fetchOrderDetails();
      if (onClose) onClose();
    } catch (e) {
      console.error("Reject failed", e);
      showToast('Failed to reject order.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusTransitionDirect = async (status) => {
    setActionLoading(true);
    try {
      await orderService.updateStatus(id, status, 'Updated status via details quick-actions.');
      showToast(`Order status updated to ${status} successfully!`, 'success');
      fetchOrderDetails();
      if (onClose) onClose();
    } catch (e) {
      console.error("Status update failed", e);
      showToast('Failed to update status: ' + (e.response?.data?.message || e.message), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusTransition = async () => {
    setActionLoading(true);
    try {
      await orderService.updateStatus(id, targetStatus, statusNotes);
      showToast(`Order status updated to ${targetStatus} successfully!`, 'success');
      setStatusOpen(false);
      setStatusNotes('');
      fetchOrderDetails();
      if (onClose) onClose();
    } catch (e) {
      console.error("Status update failed", e);
      showToast('Failed to update status: ' + (e.response?.data?.message || e.message), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApplyOffer = async (e) => {
    if (e) e.preventDefault();

    // 1. Medicine must exist
    if (!selectedOfferProduct) {
      showToast('Please select a product for the offer.', 'error');
      return;
    }
    const selectedMed = medicinesList.find(m => String(m.medicine_id) === String(selectedOfferProduct));
    if (!selectedMed) {
      showToast('Selected medicine does not exist.', 'error');
      return;
    }

    // 2. Reason is mandatory
    if (!offerReason) {
      showToast('Reason is mandatory.', 'error');
      return;
    }

    // 3. Notes check if reason is "Other"
    if (offerReason === 'Other' && !offerNotes.trim()) {
      showToast('Please specify the reason in the Notes field.', 'error');
      return;
    }

    // 4. Quantity cannot exceed available stock
    const packSize = selectedMed.pack_size || 20;
    const stripsNeeded = offerQty * packSize;
    if (selectedMedStock && stripsNeeded > selectedMedStock.availableStock) {
      showToast(`Quantity cannot exceed available stock (${selectedMedStock.availableStock} strips available).`, 'error');
      return;
    }

    // 5. Show confirmation before applying
    if (!window.confirm("Are you sure you want to apply this B2B complimentary offer to the order?")) {
      return;
    }

    try {
      setIsApplyingOffer(true);
      const reasonText = offerReason === 'Other' ? `Other: ${offerNotes}` : offerReason;
      
      await offerService.applyOffer({
        orderId: id,
        offerConfigId: null,
        offerType: 'MANUAL',
        medicineId: selectedOfferProduct,
        quantity: offerQty,
        reason: reasonText,
        notes: offerNotes
      });

      showToast('Special offer applied successfully.', 'success');
      setOffersModalOpen(false);
      // Reset form
      setSelectedOfferProduct('');
      setOfferQty(1);
      setOfferType('MANUAL');
      setOfferReason('Loyal Customer');
      setOfferNotes('');
      
      await fetchOrderDetails();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to apply offer.', 'error');
    } finally {
      setIsApplyingOffer(false);
    }
  };

  const handleRemoveOffer = async (offerId) => {
    if (!window.confirm("Are you sure you want to remove this complimentary offer item?")) return;
    try {
      await offerService.removeAppliedOffer(offerId);
      showToast('Offer removed successfully.', 'success');
      await fetchOrderDetails();
    } catch (err) {
      showToast('Failed to remove offer.', 'error');
    }
  };

  const handleApplyDetectedOffer = async () => {
    if (!detectedOffer) return;
    try {
      setIsApplyingOffer(true);
      await offerService.applyOffer({
        orderId: id,
        offerConfigId: detectedOffer.offer_config_id,
        offerType: 'AUTOMATIC',
        medicineId: detectedOffer.free_medicine_id,
        quantity: detectedOffer.free_qty,
        reason: detectedOffer.title,
        notes: 'Automatically detected eligible rule.'
      });
      showToast('Automatic promotion applied successfully.', 'success');
      setDetectedOffer(null);
      await fetchOrderDetails();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to apply promotion.', 'error');
    } finally {
      setIsApplyingOffer(false);
    }
  };

  const triggerStatusModal = (status) => {
    setTargetStatus(status);
    setStatusOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4 bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <p className="text-sm font-semibold text-slate-500">Order details not found.</p>
        <Link to="/admin/orders" className="text-xs text-brand-accent font-semibold hover:underline">Back to orders queue</Link>
      </div>
    );
  }

  const { order, items, allocations, timeline } = data;

  if (orderId) {
    return (
      <div className="space-y-4 text-xs text-slate-700 animate-slideup">
        {/* Upper Row: Summary details */}
        <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-100 rounded-xl p-3">
          <div>
            <p className="text-slate-400 font-semibold mb-0.5">Order Info</p>
            <p className="font-bold text-slate-800">Order ID: #{order.order_id}</p>
            <p className="font-bold text-slate-850">Client: {order.business_name} ({order.business_type})</p>
            <p className="text-[11px] text-slate-500 font-medium">Placement: {formatDate(order.order_date)}</p>
          </div>
          <div className="text-right flex flex-col items-end justify-center">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Status</span>
            <StatusBadge status={order.status} />
          </div>
        </div>

        {/* Medicine items table (compact) */}
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Ordered Medicines</span>
          <div className="border border-slate-200 rounded-lg overflow-hidden max-h-[160px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase">
                  <th className="px-3 py-2">Medicine</th>
                  <th className="px-3 py-2 text-center">Quantity</th>
                  <th className="px-3 py-2 text-right">Unit Rate</th>
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600 font-semibold">
                {items.map((item) => (
                  <tr key={item.order_item_id}>
                    <td className="px-3 py-2 text-slate-800">{item.medicine_name}</td>
                    <td className="px-3 py-2 text-center">{item.quantity} packs</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(item.unit_price)}</td>
                    <td className="px-3 py-2 text-right text-slate-850">{formatCurrency(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pricing breakdown */}
        <div className="flex justify-between items-start pt-1.5 border-t border-slate-100">
          <div className="space-y-1 text-slate-500 text-[11px] font-medium leading-relaxed">
            <p>Payment: <strong className="text-slate-700">Wholesale Invoice Credit</strong></p>
            <p>Destination: <strong className="text-slate-700">{order.city}, {order.state}</strong></p>
          </div>
          <div className="text-right text-[11px] font-medium space-y-1 w-48">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="text-slate-800 font-semibold">{formatCurrency(recalculatedTotals?.subtotal || order.subtotal)}</span>
            </div>
            {recalculatedTotals && recalculatedTotals.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Discount ({recalculatedTotals.discountPct}%):</span>
                <span>-{formatCurrency(recalculatedTotals.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>GST Tax:</span>
              <span className="text-slate-800 font-semibold">{formatCurrency(recalculatedTotals?.gstAmount || order.gst_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Charges:</span>
              <span className="text-slate-800 font-semibold">{formatCurrency(0)} (Free)</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-slate-850 pt-1 border-t border-slate-100">
              <span>Final Amount:</span>
              <span className="text-brand-accent font-extrabold">{formatCurrency(recalculatedTotals?.totalAmount || order.total_amount)}</span>
            </div>
          </div>
        </div>

        {/* Customer Instructions / Notes */}
        <div className="bg-slate-50 border border-slate-100 rounded-lg p-2.5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Customer Instructions</p>
          <p className="text-xs font-semibold text-slate-700">
            {order.admin_notes ? order.admin_notes : "No special instructions"}
          </p>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="bg-danger/10 border border-danger/25 text-danger p-2 rounded text-center text-xs font-bold">
            {errorMsg}
          </div>
        )}

        {/* Action buttons row */}
        <div className="flex flex-col border-t border-slate-100 pt-3 gap-3">
          {order.status === 'NEW' && canApprove && (
            <div className="flex items-center gap-2 flex-wrap bg-slate-50 p-2 rounded-lg border border-slate-150">
              <span className="text-[11px] font-semibold text-slate-500">Discount %:</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={discountPctInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setDiscountPctInput(val);
                  const numeric = parseFloat(val);
                  if (!isNaN(numeric) && numeric >= 0 && numeric <= 100) {
                    setDiscountPct(numeric);
                  }
                }}
                className="w-16 border border-slate-350 rounded px-1.5 py-0.5 text-xs text-slate-700 bg-white text-center focus:outline-none focus:border-brand-accent"
              />
              <Button
                variant="outline"
                onClick={() => {
                  const numeric = parseFloat(discountPctInput);
                  if (isNaN(numeric) || numeric < 0 || numeric > 100) {
                    showToast('Discount must be a number between 0% and 100%', 'error');
                  } else {
                    setDiscountPct(numeric);
                    showToast(`Applied ${numeric}% discount successfully.`, 'success');
                  }
                }}
                className="text-[10px] py-1 px-2 font-bold bg-white"
              >
                Apply Discount
              </Button>
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              {order.status === 'NEW' && canApprove && (
                <>
                  <Button
                    variant="success"
                    onClick={handleAcceptOrder}
                    isLoading={actionLoading}
                    className="text-xs py-1.5 px-4 font-bold"
                  >
                    Approve Order
                  </Button>
                  <Button
                    variant="danger"
                    onClick={handleRejectOrder}
                    isLoading={actionLoading}
                    className="text-xs py-1.5 px-4 font-bold"
                  >
                    Reject Order
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setOffersModalOpen(true)}
                    className="text-xs py-1.5 px-4 font-bold flex items-center gap-1 border-brand-accent text-brand-accent hover:bg-brand-accent/5"
                  >
                    <Gift className="h-4 w-4" /> Offers
                  </Button>
                </>
              )}

              {order.status === 'ACCEPTED' && canApprove && (
                <Button
                  variant="primary"
                  onClick={() => handleStatusTransitionDirect('PROCESSING')}
                  isLoading={actionLoading}
                  className="text-xs py-1.5 px-4 font-bold"
                >
                  Start Processing
                </Button>
              )}

              {order.status === 'PROCESSING' && canApprove && (
                <Button
                  variant="primary"
                  onClick={() => handleStatusTransitionDirect('PACKED')}
                  isLoading={actionLoading}
                  className="text-xs py-1.5 px-4 font-bold"
                >
                  Mark Packed
                </Button>
              )}

              {order.status === 'PACKED' && canApprove && (
                <Button
                  variant="primary"
                  onClick={() => handleStatusTransitionDirect('DISPATCHED')}
                  isLoading={actionLoading}
                  className="text-xs py-1.5 px-4 font-bold"
                >
                  Dispatch Order
                </Button>
              )}

              {order.status === 'DISPATCHED' && canApprove && (
                <Button
                  variant="success"
                  onClick={() => handleStatusTransitionDirect('DELIVERED')}
                  isLoading={actionLoading}
                  className="text-xs py-1.5 px-4 font-bold"
                >
                  Mark Delivered
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slideup">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            to="/admin/orders" 
            className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 text-slate-500 hover:text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Process Wholesale Order #{order.order_id}</h1>
            <p className="text-xs text-slate-500 font-medium">Verify credentials, allocate stock via FEFO, and manage route dispatches.</p>
          </div>
        </div>
        
        {/* Dynamic Status Action Buttons */}
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          {order.status === 'NEW' && canApprove && (
            <>
              <button
                onClick={() => setAcceptOpen(true)}
                className="bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow"
              >
                <Check className="h-4 w-4" /> Accept & Allocate
              </button>
              <button
                onClick={() => setRejectOpen(true)}
                className="bg-danger/10 hover:bg-danger text-danger hover:text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 border border-danger/20 transition-all"
              >
                <X className="h-4 w-4" /> Reject Order
              </button>
            </>
          )}

          {order.status === 'ACCEPTED' && canApprove && (
            <button
              onClick={() => triggerStatusModal('PROCESSING')}
              className="bg-brand-blue hover:bg-brand-navy text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow"
            >
              <Play className="h-4 w-4" /> Start Processing
            </button>
          )}

          {order.status === 'PROCESSING' && canApprove && (
            <button
              onClick={() => triggerStatusModal('PACKED')}
              className="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow"
            >
              <Package className="h-4 w-4" /> Mark Packed
            </button>
          )}

          {order.status === 'PACKED' && canApprove && data?.delivery && data?.delivery?.assigned_staff_id === null && (
            <button
              onClick={handleOpenDeliveryAssignment}
              className="bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow"
            >
              <Truck className="h-4 w-4" /> Assign Delivery Manager
            </button>
          )}

          {order.status === 'PACKED' && data?.delivery && data?.delivery?.assigned_staff_id !== null && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <Truck className="h-4 w-4" /> Delivery Assigned to {data.delivery.delivery_staff_name}
            </span>
          )}

          {order.status === 'DISPATCHED' && canApprove && (
            <button
              onClick={() => triggerStatusModal('DELIVERED')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow"
            >
              <CheckCircle className="h-4 w-4" /> Mark Delivered
            </button>
          )}

          {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && order.status !== 'REJECTED' && order.status !== 'NEW' && canApprove && (
            <button
              onClick={() => triggerStatusModal('CANCELLED')}
              className="text-xs text-slate-500 hover:text-danger font-semibold ml-2 hover:underline"
            >
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="bg-danger/10 border border-danger/25 text-danger p-4 rounded-xl text-xs font-semibold text-center animate-pulse">
          {errorMsg}
        </div>
      )}

      {detectedOffer && !ignoreDetected && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 shadow-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 p-2.5 rounded-xl text-white">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-emerald-900">Eligible Offer Detected!</h4>
              <p className="text-xs font-semibold text-emerald-700">{detectedOffer.title}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleApplyDetectedOffer}
              disabled={isApplyingOffer}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-xl text-xs shadow-sm transition-all"
            >
              {isApplyingOffer ? 'Applying...' : 'Apply Offer'}
            </button>
            <button
              onClick={() => setIgnoreDetected(true)}
              className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2 px-4 rounded-xl text-xs transition-all"
            >
              Ignore Offer
            </button>
          </div>
        </div>
      )}

      {/* Invoice Grid Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Info Column left */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Client profile */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Business Client details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Business Name / Entity Type</span>
                <span className="font-bold text-slate-700">{order.business_name} ({order.business_type})</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Contact Person</span>
                <span className="font-bold text-slate-700">{order.contact_person} (Ph: {order.phone})</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 font-semibold block mb-0.5">Delivery Road Destination Node</span>
                <span className="font-bold text-slate-700">{order.address}, {order.city}, {order.state} - {order.pin_code}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Business Email</span>
                <span className="font-bold text-slate-700">{order.email}</span>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block mb-0.5">Order Placement date</span>
                <span className="font-bold text-slate-700">{formatDate(order.order_date)}</span>
              </div>
            </div>
          </div>

          {/* Ordered items table */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Requested Medicine Items</h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                    <th className="px-4 py-3">Medicine</th>
                    <th className="px-4 py-3">Rate</th>
                    <th className="px-4 py-3">Requested Qty</th>
                    <th className="px-4 py-3">HSN Code</th>
                    <th className="px-4 py-3">GST Tax</th>
                    <th className="px-4 py-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 font-medium">
                  {items.map((item) => (
                    <tr key={item.order_item_id} className={item.is_complimentary ? "bg-emerald-50/45" : ""}>
                      <td className="px-4 py-3">
                        <span className="font-bold text-slate-800 block flex items-center gap-1.5">
                          {item.medicine_name}
                          {item.is_complimentary === 1 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <Gift className="h-3 w-3" /> Gifted
                            </span>
                          )}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {item.is_complimentary === 1 ? `Reason: ${item.offer_reason || 'Loyal Customer'}` : `${item.brand_name} • ${item.pack_type}`}
                        </span>
                      </td>
                      <td className="px-4 py-3">{formatCurrency(item.unit_price)}</td>
                      <td className="px-4 py-3 font-semibold">{item.quantity} Packs</td>
                      <td className="px-4 py-3 font-mono">{item.hsn_code || '3004'}</td>
                      <td className="px-4 py-3">{item.gst_percentage}%</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-800">
                        {item.is_complimentary === 1 ? (
                          <span className="text-emerald-750 font-bold">₹0.00</span>
                        ) : (
                          formatCurrency(item.subtotal)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {order.status === 'NEW' && offersList.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-250 rounded-2xl p-5 mt-4 space-y-4 animate-fadein">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                  <span className="text-emerald-700 font-bold">✔</span>
                  <span>Complimentary Products Added</span>
                </div>
                <div className="divide-y divide-emerald-200 text-xs font-semibold text-slate-700">
                  {offersList.map((off) => (
                    <div key={off.order_offer_id} className="flex justify-between items-center py-3">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-800">Medicine: {off.medicine_name}</div>
                        <div className="text-slate-500">Quantity: {off.quantity} Packs</div>
                        <div className="text-slate-500">Reason: {off.reason}</div>
                      </div>
                      <button
                        onClick={() => handleRemoveOffer(off.order_offer_id)}
                        className="text-danger hover:underline text-[10px] font-bold bg-white border border-danger/25 px-2.5 py-1 rounded-lg"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bill summary right */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Financial aggregates</h3>
            <div className="space-y-3 text-xs font-semibold text-slate-500">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <span>Items Subtotal</span>
                <span className="font-bold text-slate-700">{formatCurrency(recalculatedTotals?.subtotal || order.subtotal)}</span>
              </div>
              {recalculatedTotals && recalculatedTotals.discountAmount > 0 && (
                <div className="flex flex-col pb-2 border-b border-slate-100 text-emerald-600">
                  <div className="flex justify-between items-center">
                    <span>Discount ({recalculatedTotals.discountPct}%)</span>
                    <span className="font-bold">-{formatCurrency(recalculatedTotals.discountAmount)}</span>
                  </div>
                </div>
              )}
              {recalculatedTotals && recalculatedTotals.discountAmount > 0 && (
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span>Taxable Subtotal</span>
                  <span className="font-bold text-slate-700">{formatCurrency(recalculatedTotals.subtotal - recalculatedTotals.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <span>Calculated GST Tax</span>
                <span className="font-bold text-slate-700">{formatCurrency(recalculatedTotals?.gstAmount || order.gst_amount)}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <span>Delivery Charges</span>
                <span className="font-bold text-slate-700">{formatCurrency(0)} (Free)</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <span>Order Status</span>
                <StatusBadge status={order.status} />
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <span>Operational Priority</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${order.priority === 3 ? 'bg-danger/10 text-danger border border-danger/20' : order.priority === 2 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                  {order.priority === 3 ? '3 - Critical' : order.priority === 2 ? '2 - Priority' : '1 - Normal'}
                </span>
              </div>

              <div className="bg-brand-light p-3 rounded-xl flex items-center justify-between border border-slate-200 text-sm font-bold text-slate-800">
                <span>Total Invoice Bill:</span>
                <span className="text-brand-accent">{formatCurrency(recalculatedTotals?.totalAmount || order.total_amount)}</span>
              </div>
            </div>
          </div>

          {/* Delivery Assignment Information */}
          {data?.delivery && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 animate-fadein">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-brand-accent" /> Delivery Status & Courier Info
              </h3>
              <div className="space-y-3 text-xs font-semibold text-slate-500">
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span>Delivery Status</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    data.delivery.delivery_status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                    data.delivery.delivery_status === 'PENDING' ? 'bg-slate-100 text-slate-650' :
                    'bg-sky-100 text-sky-850'
                  }`}>
                    {data.delivery.delivery_status}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span>Assigned Courier</span>
                  <span className="font-bold text-slate-700">{data.delivery.delivery_staff_name || 'Unassigned'}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                  <span>Priority Setting</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    data.delivery.priority === 'HIGH' ? 'bg-red-100 text-red-800' :
                    data.delivery.priority === 'LOW' ? 'bg-slate-150 text-slate-600' :
                    'bg-blue-100 text-blue-800'
                  }`}>
                    {data.delivery.priority || 'NORMAL'}
                  </span>
                </div>
                {data.delivery.delivery_notes && (
                  <div className="flex flex-col pb-2 border-b border-slate-100">
                    <span className="text-[10px] uppercase text-slate-400 mb-1">Courier Dispatch Notes</span>
                    <p className="text-slate-600 font-medium bg-slate-50 p-2.5 rounded-lg border border-slate-150 whitespace-pre-wrap">{data.delivery.delivery_notes}</p>
                  </div>
                )}
                {data.delivery.dispatch_date && (
                  <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                    <span>Dispatched Date</span>
                    <span className="text-slate-600 font-medium">{formatDate(data.delivery.dispatch_date)}</span>
                  </div>
                )}
                {data.delivery.delivery_date && (
                  <div className="flex justify-between items-center pb-2">
                    <span>Delivered Date</span>
                    <span className="text-slate-600 font-medium">{formatDate(data.delivery.delivery_date)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Apply Discount Section (Only for NEW orders) */}
          {order.status === 'NEW' && canApprove && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Apply B2B Discount</h3>
              <div className="space-y-3 text-xs leading-normal">
                <p className="text-slate-500 font-medium">
                  Customer Type: <strong className="text-slate-700">{order.customer_type || 'REGULAR'}</strong><br />
                  Default Discount: <strong className="text-slate-700">{order.default_discount_percentage || '0.00'}%</strong> (Enabled: <strong className="text-slate-700">{order.discount_enabled || 'NO'}</strong>)
                </p>
                
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    onClick={() => {
                      setDiscountPct(0);
                      setDiscountPctInput('0');
                      showToast('Discount cleared locally.', 'info');
                    }}
                    className="border border-slate-200 hover:border-brand-accent p-2 rounded-lg font-bold text-slate-700 text-center hover:bg-slate-50"
                  >
                    No Discount
                  </button>
                  <button
                    onClick={() => {
                      setDiscountPct(5);
                      setDiscountPctInput('5');
                      showToast('Applied 5% discount locally.', 'success');
                    }}
                    className="border border-slate-200 hover:border-brand-accent p-2 rounded-lg font-bold text-slate-700 text-center hover:bg-slate-50"
                  >
                    5% Discount
                  </button>
                  <button
                    onClick={() => {
                      setDiscountPct(10);
                      setDiscountPctInput('10');
                      showToast('Applied 10% discount locally.', 'success');
                    }}
                    className="border border-slate-200 hover:border-brand-accent p-2 rounded-lg font-bold text-slate-700 text-center hover:bg-slate-50"
                  >
                    10% Discount
                  </button>
                  <button
                    onClick={() => {
                      setDiscountPct(15);
                      setDiscountPctInput('15');
                      showToast('Applied 15% discount locally.', 'success');
                    }}
                    className="border border-slate-200 hover:border-brand-accent p-2 rounded-lg font-bold text-slate-700 text-center hover:bg-slate-50"
                  >
                    15% Discount
                  </button>
                </div>

                {order.discount_enabled === 'YES' && parseFloat(order.default_discount_percentage) > 0 && (
                  <button
                    onClick={() => {
                      const val = parseFloat(order.default_discount_percentage);
                      setDiscountPct(val);
                      setDiscountPctInput(String(val));
                      showToast(`Applied Customer Default (${val}%) locally.`, 'success');
                    }}
                    className="w-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold p-2 rounded-lg text-center mt-2"
                  >
                    Apply Customer Default ({order.default_discount_percentage}%)
                  </button>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="text-slate-400 font-semibold block">Custom Discount Percentage (%)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="e.g. 12.5"
                      value={discountPctInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDiscountPctInput(val);
                        const numeric = parseFloat(val);
                        if (!isNaN(numeric) && numeric >= 0 && numeric <= 100) {
                          setDiscountPct(numeric);
                        }
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium text-slate-700 focus:outline-none focus:border-brand-accent"
                    />
                    <Button
                      variant="primary"
                      onClick={() => {
                        const numeric = parseFloat(discountPctInput);
                        if (isNaN(numeric) || numeric < 0 || numeric > 100) {
                          showToast('Discount must be a number between 0% and 100%', 'error');
                        } else {
                          setDiscountPct(numeric);
                          showToast(`Applied custom ${numeric}% discount successfully.`, 'success');
                        }
                      }}
                      className="px-4 text-xs py-2 shrink-0"
                    >
                      Apply
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Special notes */}
          {order.admin_notes && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-2">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Client order Notes</h4>
              <p className="text-xs text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                "{order.admin_notes}"
              </p>
            </div>
          )}
        </div>
      </div>

      {/* FEFO Allocation Details */}
      {allocations.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">First-Expiry First-Out (FEFO) Stock Allocation</h3>
          
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <th className="px-6 py-4">Medicine Item</th>
                  <th className="px-6 py-4">Allocated Batch</th>
                  <th className="px-6 py-4">Batch Expiry</th>
                  <th className="px-6 py-4 text-right">Allocated Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {allocations.map((alloc, idx) => {
                  const medName = items.find(i => i.medicine_id === alloc.medicine_id)?.medicine_name || 'Medicine';
                  return (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-semibold text-slate-800">{medName}</td>
                      <td className="px-6 py-4 font-mono"><span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-semibold">{alloc.batch_number}</span></td>
                      <td className="px-6 py-4 text-xs font-bold text-slate-500">{formatDate(alloc.expiry_date).split(',')[0]}</td>
                      <td className="px-6 py-4 text-right font-bold text-slate-800">{alloc.allocated_quantity} Packs</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Accept & FEFO confirmation Modal */}
      <Modal
        isOpen={acceptOpen}
        onClose={() => setAcceptOpen(false)}
        title="Confirm FEFO Allocation"
        size="md"
      >
        <div className="space-y-4 text-xs font-semibold text-slate-600">
          {errorMsg && (
            <div className="bg-danger/10 border border-danger/20 text-danger p-3 rounded-lg text-xs font-semibold text-center">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2 text-slate-500 leading-normal">
            <p>
              Accepting this order triggers the B2B First-Expiry First-Out (**FEFO**) inventory algorithm. 
              The system will automatically allocate stock from the earliest valid expiry batches.
            </p>
            <p>
              Adjust the dispatch priority level if required before confirmation:
            </p>
          </div>

          <div>
            <label className="block mb-1 text-slate-500">Operational Priority Level</label>
            <select
              value={priorityLevel}
              onChange={(e) => setPriorityLevel(parseInt(e.target.value))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            >
              <option value={1}>1 - Normal (Shop / Pharmacy)</option>
              <option value={2}>2 - Hospital Priority</option>
              <option value={3}>3 - Verified Critical Hospital Emergency</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <button
              type="button"
              onClick={() => setAcceptOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              variant="navy"
              onClick={handleAcceptOrder}
              isLoading={actionLoading}
              className="px-5 text-xs py-3"
            >
              Accept Order & Run FEFO
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Confirm Dialog */}
      <ConfirmDialog
        isOpen={rejectOpen}
        onClose={() => setRejectOpen(false)}
        onConfirm={handleRejectOrder}
        title="Reject Order"
        message="Are you sure you want to reject this wholesale B2B order? Rejecting cancels processing and removes the items from queue."
        confirmText="Reject Order"
        variant="danger"
      />

      {/* Status Transition Modal */}
      <Modal
        isOpen={statusOpen}
        onClose={() => setStatusOpen(false)}
        title={`Advance Order Status to: ${targetStatus}`}
        size="md"
      >
        <div className="space-y-4 text-xs font-semibold text-slate-600">
          <p className="text-slate-500">
            Confirming this step will log the progress in the order timeline and update the client tracking stepper.
          </p>
          
          <div>
            <label className="block mb-1 text-slate-500">Activity Timeline Notes (Optional)</label>
            <textarea
              rows="3"
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="e.g. Order successfully packed in carton box #4"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium"
            ></textarea>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <button
              type="button"
              onClick={() => setStatusOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              variant="navy"
              onClick={handleStatusTransition}
              isLoading={actionLoading}
              className="px-5 text-xs py-3"
            >
              Advance status
            </Button>
          </div>
        </div>
      </Modal>

      {/* Assign Delivery Manager Modal */}
      <Modal
        isOpen={assignDeliveryOpen}
        onClose={() => setAssignDeliveryOpen(false)}
        title="Assign Delivery Manager & Courier Dispatch"
        size="md"
      >
        <form onSubmit={handleSaveDeliveryAssignment} className="space-y-4 text-xs font-semibold text-slate-600">
          <p className="text-slate-500 font-medium">
            Select a Delivery Manager courier to allocate the dispatch shipment and configure operational instructions.
          </p>

          <div>
            <label className="block text-slate-500 mb-1">Select Delivery Manager *</label>
            <select
              required
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-bold"
            >
              <option value="">-- Choose Active Courier --</option>
              {deliveryManagers.map(dm => (
                <option key={dm.staff_id} value={dm.staff_id}>
                  {dm.staff_name} (ID: {dm.staff_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Delivery Priority</label>
            <select
              value={deliveryPriority}
              onChange={(e) => setDeliveryPriority(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-bold"
            >
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Delivery Instructions / Notes</label>
            <textarea
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              placeholder="e.g. Ensure boxes are kept upright. Contact before arriving."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium h-24"
            ></textarea>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAssignDeliveryOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              type="submit"
              isLoading={isAssigning}
              className="px-5 text-xs py-3"
            >
              Save Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Offers Management Modal */}
      <Modal
        isOpen={offersModalOpen}
        onClose={() => setOffersModalOpen(false)}
        title="Offers Management"
        size="lg"
      >
        <div className="space-y-6 text-xs text-slate-600 font-semibold max-h-[80vh] overflow-y-auto pr-1">
          
          {/* Tab Selection Header */}
          <div className="flex border-b border-slate-200 mb-4">
            <button
              type="button"
              onClick={() => setOffersActiveTab('automatic')}
              className={`flex-1 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                offersActiveTab === 'automatic'
                  ? 'border-brand-accent text-brand-accent bg-slate-50'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              Automatic Offers
            </button>
            <button
              type="button"
              onClick={() => setOffersActiveTab('manual')}
              className={`flex-1 py-3 text-center text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                offersActiveTab === 'manual'
                  ? 'border-brand-accent text-brand-accent bg-slate-50'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              Manual Offers
            </button>
          </div>

          {/* Automatic Offers Tab View */}
          {offersActiveTab === 'automatic' && (
            <div className="space-y-4">
              {detectedOffer && !ignoreDetected ? (
                <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 shadow-sm space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-700 text-base font-bold">✔</span>
                    <div>
                      <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider">Eligible automatic offer detected</h4>
                      <p className="text-xs font-semibold text-emerald-700 mt-1">{detectedOffer.title}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleApplyDetectedOffer}
                      disabled={isApplyingOffer}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-xl text-xs shadow-sm transition-all"
                    >
                      {isApplyingOffer ? 'Applying...' : 'Apply'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIgnoreDetected(true)}
                      className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2 px-4 rounded-xl text-xs transition-all"
                    >
                      Ignore
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-slate-400 font-bold text-xs">
                  No eligible automatic offers found.
                </div>
              )}
            </div>
          )}

          {/* Manual Offers Tab View */}
          {offersActiveTab === 'manual' && (
            <form onSubmit={handleApplyOffer} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Offer Type Dropdown */}
                <div>
                  <label className="block text-slate-500 mb-1">Offer Type</label>
                  <select
                    value={offerManualType}
                    onChange={(e) => setOfferManualType(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                  >
                    <option value="Complimentary Product">Complimentary Product</option>
                    <option value="Complimentary Quantity">Complimentary Quantity</option>
                    <option value="Flat Offer">Flat Offer</option>
                    <option value="Percentage Offer">Percentage Offer</option>
                  </select>
                </div>

                {/* Searchable Dropdown for Medicines */}
                <div>
                  <label className="block text-slate-500 mb-1">Search & Select Medicine</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Type to filter medicines..."
                      value={searchMedicineQuery}
                      onChange={(e) => setSearchMedicineQuery(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                    />
                    {searchMedicineQuery && (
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
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
                            >
                              {m.medicine_name} (Stock: {m.total_stock} Strips)
                            </button>
                          ))
                        }
                        {medicinesList.filter(m => m.medicine_name.toLowerCase().includes(searchMedicineQuery.toLowerCase())).length === 0 && (
                          <div className="p-3 text-center text-slate-400 text-[11px]">No medicines match filter.</div>
                        )}
                      </div>
                    )}
                    {selectedOfferProduct && (
                      <p className="text-[10px] text-brand-accent font-bold mt-1">
                        Selected: {medicinesList.find(m => String(m.medicine_id) === String(selectedOfferProduct))?.medicine_name}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <option value="Festival Gift">Festival Gift</option>
                    <option value="Owner Special">Owner Special</option>
                    <option value="Relationship Maintenance">Relationship Maintenance</option>
                    <option value="Delayed Delivery Compensation">Delayed Delivery Compensation</option>
                    <option value="Complaint Resolution">Complaint Resolution</option>
                    <option value="Bulk Purchase Appreciation">Bulk Purchase Appreciation</option>
                    <option value="Marketing Promotion">Marketing Promotion</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Conditional Notes Box if "Other" is selected */}
              {offerReason === 'Other' && (
                <div className="animate-fadein">
                  <label className="block text-slate-500 mb-1">Notes (Mandatory for "Other")</label>
                  <textarea
                    value={offerNotes}
                    onChange={(e) => setOfferNotes(e.target.value)}
                    placeholder="Please specify custom reason details..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium h-20"
                    required
                  ></textarea>
                </div>
              )}

              {/* Optional Notes Box if "Other" is NOT selected */}
              {offerReason !== 'Other' && (
                <div>
                  <label className="block text-slate-500 mb-1">Notes (Optional)</label>
                  <textarea
                    value={offerNotes}
                    onChange={(e) => setOfferNotes(e.target.value)}
                    placeholder="Provide additional details..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium h-20"
                  ></textarea>
                </div>
              )}

              {/* Stock Availability Section */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Stock Availability (Strips)</h5>
                {selectedMedStock ? (
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-white border border-slate-150 rounded-lg p-2">
                      <span className="text-slate-400 block text-[10px] mb-0.5">Current Stock</span>
                      <strong className="text-slate-800 font-bold">{selectedMedStock.currentStock}</strong>
                    </div>
                    <div className="bg-white border border-slate-150 rounded-lg p-2">
                      <span className="text-slate-400 block text-[10px] mb-0.5">Reserved Stock</span>
                      <strong className="text-amber-700 font-bold">{selectedMedStock.reservedStock}</strong>
                    </div>
                    <div className="bg-white border border-slate-150 rounded-lg p-2">
                      <span className="text-slate-400 block text-[10px] mb-0.5">Available Stock</span>
                      <strong className="text-emerald-700 font-bold">{selectedMedStock.availableStock}</strong>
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
                    <span className="text-slate-500 font-bold">Estimated Cost (Quantity × Purchase Price):</span>
                    <strong className="text-brand-accent font-bold text-sm">{formatCurrency(estimatedCost)}</strong>
                  </div>
                );
              })()}

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOffersModalOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:underline"
                >
                  Cancel
                </button>
                <Button
                  type="submit"
                  isLoading={isApplyingOffer}
                  className="px-5 text-xs py-3 bg-brand-accent hover:bg-brand-accent/90 text-white rounded-xl"
                >
                  Apply Offer
                </Button>
              </div>
            </form>
          )}

        </div>
      </Modal>
    </div>
  );
};

export default OrderDetailsPage;
