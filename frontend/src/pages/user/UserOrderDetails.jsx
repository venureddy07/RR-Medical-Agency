import React, { useEffect, useState } from 'react';
import { Truck, Check, Clock, ShieldAlert, Eye, Download, X } from 'lucide-react';
import orderService from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { downloadInvoicePDF } from '../../utils/invoicePDF.js';

export const UserOrderDetails = ({ orderId }) => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  // Calculate original total before discount (with GST)
  const originalTotal = React.useMemo(() => {
    const items = data?.items;
    if (!items) return 0;
    return items.reduce((sum, item) => {
      const qty = parseInt(item.quantity) || 0;
      const price = parseFloat(item.unit_price) || 0;
      const gstPct = parseFloat(item.gst_percentage) || 0;
      const itemSub = qty * price;
      const itemGst = itemSub * (gstPct / 100);
      return sum + itemSub + itemGst;
    }, 0);
  }, [data?.items]);

  useEffect(() => {
    const fetchOrderDetails = async () => {
      try {
        setIsLoading(true);
        const res = await orderService.getById(orderId);
        setData(res);
      } catch (e) {
        console.error("Failed to load details for order", orderId, e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchOrderDetails();
  }, [orderId]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <p className="text-xs text-slate-400 text-center py-6">Unable to retrieve order details.</p>
    );
  }

  const { order, items, allocations, timeline } = data;
  const complimentaryItems = React.useMemo(() => {
    if (!data) return [];
    const fromItems = data.items ? data.items.filter(item => item.is_complimentary === 1) : [];
    if (fromItems.length > 0) return fromItems;
    return data.offers || [];
  }, [data]);

  // Stepper helper
  const steps = [
    { key: 'NEW', label: 'Order Placed' },
    { key: 'ACCEPTED', label: 'Accepted / Allocated' },
    { key: 'PROCESSING', label: 'Processing' },
    { key: 'PACKED', label: 'Packed' },
    { key: 'DISPATCHED', label: 'Dispatched' },
    { key: 'DELIVERED', label: 'Delivered' }
  ];

  // Find index of current status in steps
  const currentIdx = steps.findIndex(s => s.key === order.status);

  return (
    <div className="space-y-6 text-slate-700">
      
      {/* Visual Stepper tracker */}
      {order.status !== 'CANCELLED' && order.status !== 'REJECTED' && (
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 shadow-sm">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-6 text-center">Live Distribution Tracker</h4>
          
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative w-full">
            {/* Connector Line */}
            <div className="absolute left-1/2 top-0 bottom-0 md:left-4 md:right-4 md:top-1/2 h-full md:h-1 w-1 md:w-auto bg-slate-200 -translate-x-1/2 md:translate-x-0 md:-translate-y-1/2 -z-1" />
            
            {steps.map((step, idx) => {
              const isCompleted = idx < currentIdx || order.status === 'DELIVERED';
              const isCurrent = idx === currentIdx;
              const stepTime = timeline.find(t => t.status === step.key)?.created_at;

              return (
                <div key={step.key} className="flex flex-row md:flex-col items-center gap-3 relative z-10 w-full md:w-auto">
                  {/* Indicator Dot */}
                  <div className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-semibold ${
                    isCompleted 
                      ? 'bg-success border-success text-white' 
                      : isCurrent 
                        ? 'bg-brand-accent border-brand-accent text-white animate-pulse' 
                        : 'bg-white border-slate-200 text-slate-400'
                  }`}>
                    {isCompleted ? <Check className="h-4 w-4" /> : idx + 1}
                  </div>
                  
                  {/* Label & Timestamp */}
                  <div className="text-left md:text-center">
                    <span className={`block text-[11px] font-bold ${isCurrent ? 'text-brand-accent' : isCompleted ? 'text-slate-800' : 'text-slate-400'}`}>
                      {step.label}
                    </span>
                    {stepTime && (
                      <span className="block text-[8px] text-slate-400 mt-0.5">{formatDate(stepTime).split(',')[1]}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}




      {/* Cancelled/Rejected state */}
      {(order.status === 'CANCELLED' || order.status === 'REJECTED') && (
        <div className="bg-danger/5 border border-danger/15 rounded-2xl p-4 flex gap-3 text-xs text-danger">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold uppercase tracking-wider">Order {order.status}</p>
            <p className="text-[11px] text-danger/80">This wholesale order has been {order.status.toLowerCase()}. Details of cancellation have been logged by the manager.</p>
          </div>
        </div>
      )}

      {/* Invoice Grid */}
      <div className="grid md:grid-cols-2 gap-4 text-xs bg-slate-50 border border-slate-100 p-4 rounded-xl">
        <div className="space-y-1">
          <p className="text-slate-400 font-semibold">B2B Delivery Destination</p>
          <p className="font-bold text-slate-700">{order.business_name}</p>
          <p className="text-slate-500">{order.address}, {order.city}, {order.state} - {order.pin_code}</p>
        </div>
        <div className="space-y-1 text-left md:text-right">
          <p className="text-slate-400 font-semibold">Wholesale Invoice Meta</p>
          <p className="font-semibold text-slate-700">Order ID: #{order.order_id}</p>
          <p className="text-slate-500">Placed: {formatDate(order.order_date)}</p>
          <p className="text-slate-500">Operational Priority: <span className="font-bold text-brand-blue">{order.priority === 3 ? 'Critical Hospital' : order.priority === 2 ? 'Hospital Priority' : 'Normal Shop'}</span></p>
        </div>
      </div>

      {/* Items list */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Medicine Items list</h4>
        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3">GST Tax</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600 font-medium">
              {items.map((item) => (
                <tr key={item.order_item_id} className={item.is_complimentary === 1 ? "bg-emerald-50/45" : ""}>
                  <td className="px-4 py-3">
                    <span className="font-bold text-slate-700 block flex items-center gap-1.5">
                      {item.medicine_name}
                      {item.is_complimentary === 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          🎁 Gifted
                        </span>
                      )}
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      {item.is_complimentary === 1 ? `Reason: ${item.offer_reason || 'Loyal Customer'}` : `${item.brand_name} • ${item.pack_type}`}
                    </span>
                  </td>
                  <td className="px-4 py-3">{formatCurrency(item.unit_price)}</td>
                  <td className="px-4 py-3 font-semibold">{item.quantity} Packs</td>
                  <td className="px-4 py-3">{item.gst_percentage}%</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-700">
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

        {complimentaryItems.length > 0 && (
          <div className="bg-emerald-50 border border-emerald-250 rounded-2xl p-5 mt-4">
            <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5 mb-3">
              🎁 Complimentary Products Added
            </h4>
            <div className="border border-emerald-200 rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-100/50 border-b border-emerald-200 text-emerald-800 font-semibold uppercase">
                    <th className="px-4 py-2">Medicine</th>
                    <th className="px-4 py-2">Quantity</th>
                    <th className="px-4 py-2 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100 text-slate-700 font-medium">
                  {complimentaryItems.map((item, idx) => (
                    <tr key={item.order_offer_id || item.order_item_id || idx}>
                      <td className="px-4 py-2.5">
                        <span className="font-bold text-slate-800">{item.medicine_name}</span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          Reason: {item.offer_reason || item.reason || 'Loyal Customer'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">{item.quantity} Packs</td>
                      <td className="px-4 py-2.5 text-right text-emerald-700 font-bold">FREE / Rs.0.00</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[10px] text-emerald-700 mt-3 font-bold italic">
              "Thank you for your continued business with RR Medical Agency."
            </p>
          </div>
        )}
      </div>

      {/* FEFO Allocation timeline */}
      {allocations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">FEFO Batch Allocation Details</h4>
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                  <th className="px-4 py-3">Medicine Name</th>
                  <th className="px-4 py-3">Allocated Batch No</th>
                  <th className="px-4 py-3">Batch Expiry</th>
                  <th className="px-4 py-3 text-right">Allocated Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600 font-medium">
                {allocations.map((alloc, idx) => {
                  const medName = items.find(i => i.medicine_id === alloc.medicine_id)?.medicine_name || 'Medicine';
                  return (
                    <tr key={idx}>
                      <td className="px-4 py-3 font-bold text-slate-700">{medName}</td>
                      <td className="px-4 py-3"><span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-mono font-semibold">{alloc.batch_number}</span></td>
                      <td className="px-4 py-3 text-danger font-semibold">{formatDate(alloc.expiry_date).split(',')[0]}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-700">{alloc.allocated_quantity} Packs</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invoice Totals */}
      <div className="border-t border-slate-200 pt-4 flex flex-col items-end gap-1.5 text-xs text-slate-500">
        <div className="flex justify-between w-64 font-semibold">
          <span>Items Subtotal:</span>
          <span className="font-bold text-slate-700">{formatCurrency(order.subtotal)}</span>
        </div>
        {parseFloat(order.discount_amount) > 0 && (
          <div className="flex justify-between w-64 font-semibold">
            <span>Original Total (before discount):</span>
            <span className="font-bold text-slate-700">{formatCurrency(originalTotal)}</span>
          </div>
        )}
        {parseFloat(order.discount_amount) > 0 && (
          <div className="flex flex-col w-64 text-emerald-600 font-semibold">
            <div className="flex justify-between">
              <span>Discount ({order.discount_percentage}%):</span>
              <span className="font-bold">-{formatCurrency(order.discount_amount)}</span>
            </div>
          </div>
        )}
        {parseFloat(order.discount_amount) > 0 && (
          <div className="flex justify-between w-64 font-semibold">
            <span>Taxable Subtotal:</span>
            <span className="font-bold text-slate-700">{formatCurrency(order.subtotal - order.discount_amount)}</span>
          </div>
        )}
        <div className="flex justify-between w-64 font-semibold">
          <span>GST Tax Amount:</span>
          <span className="font-bold text-slate-700">{formatCurrency(order.gst_amount)}</span>
        </div>
        <div className="flex justify-between w-64 font-semibold">
          <span>Status:</span>
          <span className="font-bold"><StatusBadge status={order.status} /></span>
        </div>
        {order.approved_by && (
          <div className="flex justify-between w-64 font-semibold">
            <span>Approved By:</span>
            <span className="font-bold text-slate-700">{order.approved_by} ({order.approved_role?.replace('_', ' ')})</span>
          </div>
        )}
        {order.approved_at && (
          <div className="flex justify-between w-64 font-semibold">
            <span>Approval Date:</span>
            <span className="font-bold text-slate-700">{formatDate(order.approved_at).split(',')[0]}</span>
          </div>
        )}
        <div className="flex justify-between w-64 text-sm font-bold border-t border-slate-100 pt-1.5 text-slate-800">
          <span>Final Total:</span>
          <span className="text-brand-accent">{formatCurrency(order.total_amount)}</span>
        </div>
      </div>

      {/* Invoice Actions for Completed Orders */}
      {order.status === 'DELIVERED' && (
        <div className="flex gap-3 justify-end border-t border-slate-200 pt-4">
          <button
            onClick={() => setInvoiceOpen(true)}
            className="rounded-lg border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50 text-xs flex items-center gap-1.5 transition-colors"
          >
            <Eye className="h-4 w-4" /> View Invoice
          </button>
          <button
            onClick={() => downloadInvoicePDF(order, items, allocations)}
            className="rounded-lg bg-brand-accent hover:bg-brand-accent/90 text-white font-bold px-4 py-2 flex items-center gap-1.5 text-xs shadow-sm transition-colors"
          >
            <Download className="h-4 w-4" /> Download PDF
          </button>
        </div>
      )}

      {/* Invoice Modal for B2B Customer */}
      <Modal
        isOpen={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        title="B2B Wholesale Tax Invoice"
        size="lg"
      >
        <div className="space-y-6 text-slate-800 text-xs animate-slideup p-2 font-semibold">
          {/* Invoice Header */}
          <div className="flex justify-between items-start border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">RR MEDICAL AGENCY</h2>
              <p className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">Wholesale Medical Distribution</p>
              <p className="text-[9px] text-slate-500 mt-1">Regd Office: B-12, Sector-6, Noida, UP - 201301</p>
            </div>
            <div className="text-right">
              <span className="inline-block bg-brand-blue/10 px-2 py-1 rounded text-xs text-brand-blue font-bold tracking-wider mb-2">TAX INVOICE</span>
              <p className="text-slate-400">Invoice Number: <strong className="text-slate-800 font-mono">INV-ORD-{order.order_id}</strong></p>
              <p className="text-slate-400">Order ID: <strong className="text-slate-800 font-mono">#ORD-{order.order_id}</strong></p>
            </div>
          </div>

          {/* Metadata Info (Grid) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 border border-slate-100 rounded-xl p-4">
            <div>
              <span className="text-[9px] text-slate-400 uppercase font-bold">Order Date</span>
              <span className="block font-bold text-slate-700 mt-0.5">{order.order_date.split('T')[0]}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 uppercase font-bold">Order Time</span>
              <span className="block font-bold text-slate-700 mt-0.5">{order.order_date.split('T')[1]?.substring(0, 5)}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 uppercase font-bold">Approval Date</span>
              <span className="block font-bold text-slate-700 mt-0.5">{order.approved_at ? order.approved_at.split('T')[0] : 'N/A'}</span>
            </div>
            <div>
              <span className="text-[9px] text-slate-400 uppercase font-bold">Invoice Generated</span>
              <span className="block font-bold text-slate-700 mt-0.5">{new Date().toLocaleDateString()}</span>
            </div>
          </div>

          {/* Customer Details section */}
          <div className="border border-slate-200 rounded-xl p-4">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Customer Details</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <p className="text-slate-400">Business Name: <strong className="text-slate-800">{order.business_name}</strong></p>
                <p className="text-slate-400">Owner Name: <strong className="text-slate-800">{order.contact_person}</strong></p>
                <p className="text-slate-400">Customer ID: <strong className="text-slate-800">#C-{order.customer_id}</strong></p>
                {order.gst_number && <p className="text-slate-400">GST Number: <strong className="text-slate-800 font-mono">{order.gst_number}</strong></p>}
                {order.drug_license_number && <p className="text-slate-400">Drug License: <strong className="text-slate-800 font-mono">{order.drug_license_number}</strong></p>}
              </div>
              <div className="space-y-1.5">
                <p className="text-slate-400">Phone: <strong className="text-slate-800">{order.phone}</strong></p>
                <p className="text-slate-400">Email: <strong className="text-slate-800 font-mono">{order.email}</strong></p>
                <p className="text-slate-400">Delivery Address:</p>
                <p className="text-slate-700 leading-relaxed font-semibold">{order.address}, {order.city}, {order.state} - {order.pin_code}</p>
              </div>
            </div>
          </div>

          {/* Order Items Table */}
          <div className="space-y-2">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Order Details</h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase">
                    <th className="px-4 py-3">Medicine Name</th>
                    <th className="px-4 py-3">Batch Number</th>
                    <th className="px-4 py-3">Expiry Date</th>
                    <th className="px-4 py-3 text-center">Quantity</th>
                    <th className="px-4 py-3">Unit Price</th>
                    <th className="px-4 py-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
                  {items.map((item) => {
                    const itemAlloc = allocations.filter(a => a.medicine_id === item.medicine_id);
                    const batchNo = itemAlloc.map(a => a.batch_number).join(', ') || 'N/A';
                    const expiry = itemAlloc.map(a => a.expiry_date ? a.expiry_date.split('T')[0] : '').filter(Boolean).join(', ') || 'N/A';

                    return (
                      <tr key={item.order_item_id} className={item.is_complimentary === 1 ? "bg-emerald-50/45" : ""}>
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-800 block flex items-center gap-1.5">
                            {item.medicine_name}
                            {item.is_complimentary === 1 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                🎁 Gifted
                              </span>
                            )}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {item.is_complimentary === 1 ? `Reason: ${item.offer_reason || 'Loyal Customer'}` : item.brand_name}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{batchNo}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{expiry}</td>
                        <td className="px-4 py-3 text-center">{item.quantity} Packs</td>
                        <td className="px-4 py-3">{item.is_complimentary === 1 ? "₹0.00" : formatCurrency(item.unit_price)}</td>
                        <td className="px-4 py-3 text-right font-bold text-slate-800">
                          {item.is_complimentary === 1 ? (
                            <span className="text-emerald-750 font-bold">₹0.00</span>
                          ) : (
                            formatCurrency(item.subtotal)
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Summary (Totals) */}
          <div className="flex flex-col items-end border-t border-slate-200 pt-4 space-y-1.5">
            <div className="flex justify-between w-64 text-slate-500 font-semibold">
              <span>Subtotal:</span>
              <span className="font-bold text-slate-800">{formatCurrency(order.subtotal)}</span>
            </div>
            {parseFloat(order.discount_amount) > 0 && (
              <div className="flex justify-between w-64 text-emerald-600 font-semibold">
                <span>Discount ({order.discount_percentage}%):</span>
                <span className="font-bold">-{formatCurrency(order.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between w-64 text-slate-500 font-semibold">
              <span>GST:</span>
              <span className="font-bold text-slate-800">{formatCurrency(order.gst_amount)}</span>
            </div>
            <div className="flex justify-between w-64 text-slate-500 font-semibold">
              <span>Delivery Charges:</span>
              <span className="font-bold text-emerald-600">₹0.00 (Free)</span>
            </div>
            <div className="flex justify-between w-64 text-sm font-bold border-t border-slate-100 pt-2 text-slate-900">
              <span>Grand Total:</span>
              <span className="text-brand-accent">{formatCurrency(order.total_amount)}</span>
            </div>
          </div>

          {/* Order Info & Processing metadata */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Order Information</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <span className="text-[9px] text-slate-400 block font-bold">Approved By</span>
                <span className="font-bold text-slate-700 mt-0.5">{order.approved_by || 'System Auto-Processor'}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 block font-bold">Approved Role</span>
                <span className="font-bold text-slate-700 mt-0.5">{order.approved_role || 'Auto-System'}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 block font-bold">Order Status</span>
                <span className="font-bold text-slate-700 mt-0.5">{order.status}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 block font-bold">Payment Status</span>
                <span className="font-bold text-slate-700 mt-0.5">{order.status === 'DELIVERED' ? 'Settled' : 'Pending'}</span>
              </div>
            </div>
          </div>

          {/* Footer and PDF Trigger */}
          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <p className="text-[10px] text-slate-400 italic font-semibold">"Thank you for choosing RR Medical Agency."</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setInvoiceOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 font-bold text-slate-500 hover:bg-slate-50 text-xs transition-all"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => downloadInvoicePDF(order, items, allocations)}
                className="rounded-lg bg-brand-accent hover:bg-brand-accent/90 text-white font-bold px-4 py-2 flex items-center gap-1.5 text-xs shadow-sm transition-all"
              >
                <Download className="h-4 w-4" /> Download PDF
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default UserOrderDetails;
