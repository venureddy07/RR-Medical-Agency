import React, { useEffect, useState, useContext } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { RotateCcw, AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';
import orderService from '../../services/orderService.js';
import { CartContext } from '../../context/CartContext.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import Button from '../../components/ui/Button.jsx';

export const ReorderPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToCart } = useContext(CartContext);
  const orderId = searchParams.get('orderId');

  const [validation, setValidation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const validate = async () => {
      if (!orderId) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        // Call backend API that does structural validations
        const data = await orderService.validateReorder(orderId);
        setValidation(data);
      } catch (e) {
        console.error("Reorder validation failed", e);
        setError("Unable to validate the previous order. Check if items have been permanently deleted.");
      } finally {
        setIsLoading(false);
      }
    };
    validate();
  }, [orderId]);

  const handleConfirmReorder = () => {
    if (!validation || validation.validItems.length === 0) return;

    // Add each validated item to the cart
    for (let item of validation.validItems) {
      // Mock medicine object for cartContext
      const mockMedicine = {
        medicine_id: item.medicine_id,
        medicine_name: item.medicine_name,
        brand_name: item.medicine_name.split(' ')[0], // fallback
        pack_type: item.pack_type || 'Pack',
        wholesale_price: item.wholesale_price,
        minimum_order_quantity: item.minimum_order_quantity || 10
      };

      addToCart(mockMedicine, item.quantity);
    }

    // Redirect to cart
    navigate('/user/cart?reordered=true');
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  if (error || !orderId) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4 bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Reorder Validation Error</h3>
        <p className="text-xs text-slate-500">{error || "No order ID specified to duplicate."}</p>
        <Link to="/user/history" className="text-xs text-brand-accent font-semibold hover:underline block pt-2">Back to Order History</Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-slideup">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Replicate Wholesale Order #{orderId}</h1>
        <p className="text-xs text-slate-500 font-medium">We verified stock levels and current prices for all items in this invoice.</p>
      </div>

      {/* Warnings & adjustments */}
      {validation.warnings.length > 0 && (
        <div className="bg-warning/5 border border-warning/20 text-warning-800 rounded-2xl p-5 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-warning">
            <AlertTriangle className="h-5 w-5" />
            <span>Catalogue Adjustments Made</span>
          </div>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            {validation.warnings.map((warn, i) => (
              <li key={i}>{warn}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Valid items list */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-success" />
          <span>Valid Items to Add ({validation.validItems.length})</span>
        </h3>

        {validation.validItems.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No valid items remaining in this order to replicate.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {validation.validItems.map((item) => (
              <div key={item.medicine_id} className="py-3 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-slate-800">{item.medicine_name}</p>
                  <p className="text-slate-400">Validated Rate: {formatCurrency(item.wholesale_price)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-700">{item.quantity} Packs</p>
                  <p className="font-bold text-brand-accent">{formatCurrency(item.wholesale_price * item.quantity)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer trigger */}
      <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-4">
        <span className="text-xs text-slate-500">
          * Outdated pricing has been adjusted to the current catalog rates.
        </span>
        
        <div className="flex items-center gap-3">
          <Link to="/user/history" className="text-xs font-semibold text-slate-500 hover:underline">
            Cancel
          </Link>
          <Button
            variant="primary"
            onClick={handleConfirmReorder}
            disabled={validation.validItems.length === 0}
            className="text-xs py-2 px-5 flex items-center gap-1.5"
          >
            Confirm & Add to Cart <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ReorderPage;
