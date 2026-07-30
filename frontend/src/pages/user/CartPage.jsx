import React, { useContext, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShoppingCart, Trash2, ArrowLeft, ShieldAlert, Check } from 'lucide-react';
import { CartContext } from '../../context/CartContext.jsx';
import orderService from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import Button from '../../components/ui/Button.jsx';
import useToast from '../../hooks/useToast.js';

export const CartPage = () => {
  const navigate = useNavigate();
  const { cartItems, updateQuantity, removeFromCart, clearCart, cartSummary } = useContext(CartContext);
  const { showToast } = useToast();
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState(null);
  const [error, setError] = useState('');

  const handleQtyChange = (medicineId, buyBy, val, totalStock) => {
    if (val === '') {
      updateQuantity(medicineId, buyBy, 1);
      return;
    }
    if (val.includes('.')) return;
    const qty = parseInt(val);
    if (isNaN(qty)) return;
    updateQuantity(medicineId, buyBy, qty);
  };

  const handleClearCart = () => {
    clearCart();
    showToast('Wholesale order cart cleared.', 'warning');
  };

  const handleRemoveItem = (id, buyBy, name) => {
    removeFromCart(id, buyBy);
    showToast(`Removed ${name} from cart.`, 'info');
  };

  const handleCheckout = async () => {
    setError('');
    setIsLoading(true);

    try {
      // Re-map items to API requirements: [{ medicine_id, quantity, buy_by }]
      const apiItems = cartItems.map(i => ({
        medicine_id: i.medicine_id,
        quantity: i.quantity,
        buy_by: i.buy_by || 'PACK'
      }));

      const res = await orderService.place(apiItems, notes);
      
      setPlacedOrderId(res.orderId);
      setSuccess(true);
      clearCart();
      showToast('Wholesale order placed successfully!', 'success');
    } catch (err) {
      console.error("Order submission failed:", err);
      const msg = err.response?.data?.message || 'Failed to place wholesale order. Please verify stock.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-6 animate-slideup">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success">
          <Check className="h-10 w-10" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800">Wholesale Order Placed!</h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Your bulk pharmaceutical order has been submitted. The order is enqueued in our distribution FIFO processing line.
        </p>
        
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 max-w-xs mx-auto text-sm text-left">
          <p className="text-slate-600 font-semibold">Order Reference: <strong className="text-brand-blue font-bold">#{placedOrderId}</strong></p>
          <p className="text-slate-600 font-semibold mt-1">Total Bill: <strong className="text-slate-700">{formatCurrency(cartSummary.total)}</strong></p>
        </div>

        <div className="flex gap-4 max-w-xs mx-auto">
          <Button 
            variant="primary" 
            onClick={() => navigate(`/user/orders?id=${placedOrderId}`)}
            className="flex-1 text-xs"
          >
            Track Order
          </Button>
          <Button 
            variant="outline" 
            onClick={() => navigate('/user/home')}
            className="flex-1 text-xs"
          >
            Back Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slideup">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Wholesale Shopping Cart</h1>
        <p className="text-xs text-slate-500">Review your bulk quantities and HSN/GST billing breakdown.</p>
      </div>

      {cartItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <ShoppingCart className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold">Your wholesale cart is empty.</p>
          <Link to="/user/medicines" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-accent hover:underline">
            <ArrowLeft className="h-3 w-3" /> Browse Medicine Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cart items list */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Items ({cartSummary.itemCount})</span>
                <button 
                  onClick={handleClearCart}
                  className="text-xs text-danger font-semibold hover:underline flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear Cart
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {cartItems.map((item) => {
                  const isStrip = item.buy_by === 'STRIP';
                  const maxQty = isStrip ? item.total_stock : Math.floor(item.total_stock / (item.pack_size || 20));
                  return (
                    <div key={`${item.medicine_id}-${item.buy_by}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-800">{item.medicine_name}</p>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isStrip ? 'bg-indigo-50 text-indigo-600 border border-indigo-200' : 'bg-emerald-50 text-emerald-600 border border-emerald-200'}`}>
                            {item.buy_by}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">Brand: {item.brand_name} • Pack: {item.pack_type}</p>
                        <p className="text-xs text-slate-500">Unit rate: {formatCurrency(item.wholesale_price)} (GST: {item.gst_percentage}%)</p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-6">
                        {/* Quantity input */}
                        <div className="flex items-center border border-slate-300 rounded-lg p-0.5 bg-slate-50">
                          <button
                            onClick={() => updateQuantity(item.medicine_id, item.buy_by, item.quantity - 1)}
                            disabled={item.quantity <= 1}
                            className="h-7 w-7 text-xs font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent rounded flex items-center justify-center"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={maxQty}
                            value={item.quantity}
                            onChange={(e) => handleQtyChange(item.medicine_id, item.buy_by, e.target.value, item.total_stock)}
                            className="w-12 text-center text-xs font-bold text-slate-700 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            onClick={() => updateQuantity(item.medicine_id, item.buy_by, item.quantity + 1)}
                            disabled={item.quantity >= maxQty}
                            className="h-7 w-7 text-xs font-bold text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent rounded flex items-center justify-center"
                          >
                            +
                          </button>
                        </div>

                        {/* Item Total */}
                        <div className="text-right w-24">
                          <p className="text-xs text-slate-400">Subtotal</p>
                          <p className="text-sm font-bold text-slate-800">{formatCurrency(item.wholesale_price * item.quantity)}</p>
                        </div>

                        {/* Remove Button */}
                        <button
                          onClick={() => handleRemoveItem(item.medicine_id, item.buy_by, item.medicine_name)}
                          className="text-slate-400 hover:text-danger p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Admin notes input */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 shadow-sm">
              <label className="block text-xs font-bold text-slate-700">Special Instructions / Notes (Optional)</label>
              <textarea
                rows="3"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Specify delivery timing requests, emergency markers, or verification notes..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none"
              ></textarea>
            </div>
          </div>

          {/* Pricing Breakdown summary */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Order Invoice Summary</h3>
              
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal Amount</span>
                  <span>{formatCurrency(cartSummary.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Aggregated GST Tax</span>
                  <span>{formatCurrency(cartSummary.gstAmount)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-500 font-semibold">
                  <span>Total Items</span>
                  <span>{cartSummary.itemCount} meds ({cartSummary.totalQty} packs)</span>
                </div>
                
                <hr className="border-slate-100 my-2" />

                <div className="flex items-center justify-between text-sm font-bold text-slate-800">
                  <span>Grand Total Bill</span>
                  <span className="text-brand-accent">{formatCurrency(cartSummary.total)}</span>
                </div>
              </div>

              {error && (
                <div className="bg-danger/10 border border-danger/20 text-danger p-3 rounded-lg text-xs font-semibold">
                  {error}
                </div>
              )}

              <Button
                variant="primary"
                onClick={handleCheckout}
                className="w-full py-3 text-xs"
                isLoading={isLoading}
              >
                Place Wholesale Order
              </Button>
              
              <Link 
                to="/user/medicines" 
                className="block text-center text-xs font-semibold text-slate-500 hover:underline pt-2"
              >
                Continue Ordering Medicines
              </Link>
            </div>

            {/* Security disclaimer */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-[10px] text-slate-500 leading-relaxed flex gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-slate-400" />
              <p>
                Wholesale stock quantities are reserved only upon administrator order confirmation. The order is processed in FIFO order. Priority ordering is applied automatically to verified hospital accounts.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CartPage;
