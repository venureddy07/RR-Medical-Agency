import React, { useEffect, useState, useContext } from 'react';
import { ShoppingCart, Check } from 'lucide-react';
import medicineService from '../../services/medicineService.js';
import { CartContext } from '../../context/CartContext.jsx';
import { AuthContext } from '../../context/AuthContext.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Button from '../../components/ui/Button.jsx';
import useToast from '../../hooks/useToast.js';

export const MedicineDetails = ({ medicineId, onClose }) => {
  const { addToCart } = useContext(CartContext);
  const { user: loggedInUser } = useContext(AuthContext);
  const { showToast } = useToast();

  const [medicine, setMedicine] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchMedicine = async () => {
      try {
        setIsLoading(true);

        const data = await medicineService.getById(medicineId);

        setMedicine(data);
        setQuantity(data.total_stock > 0 ? 1 : 0);
      } catch (err) {
        console.error(err);
        setError('Unable to load medicine details.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMedicine();
  }, [medicineId]);

  const handleQuantityChange = (value) => {
    setError('');

    if (value === '') {
      setQuantity('');
      return;
    }

    if (value.includes('.')) {
      showToast('Decimals are not allowed.', 'error');
      setError('Decimals are not allowed.');
      return;
    }

    const qty = parseInt(value);

    if (isNaN(qty)) {
      setQuantity('');
      return;
    }

    if (qty < 1) {
      setQuantity(1);
      setError('Minimum quantity is 1.');
      return;
    }

    if (qty > medicine.total_stock) {
      setQuantity(medicine.total_stock);
      setError(`Maximum available quantity is ${medicine.total_stock}.`);
      return;
    }

    setQuantity(qty);
  };

  const handleIncrement = () => {
    setError('');

    setQuantity(prev => {
      const qty = parseInt(prev) || 0;

      if (qty >= medicine.total_stock) return medicine.total_stock;

      return qty + 1;
    });
  };

  const handleDecrement = () => {
    setError('');

    setQuantity(prev => {
      const qty = parseInt(prev) || 0;

      if (qty <= 1) return 1;

      return qty - 1;
    });
  };

  const handleAddToCart = () => {
    if (!medicine) return;

    const qty = parseInt(quantity);

    if (qty < 1 || isNaN(qty)) {
      setError('Minimum quantity is 1.');
      return;
    }

    if (qty > medicine.total_stock) {
      setError(`Maximum available quantity is ${medicine.total_stock}.`);
      return;
    }

    addToCart(medicine, qty);

    showToast(
      `${qty} pack(s) of ${medicine.medicine_name} added successfully.`,
      'success'
    );

    setAdded(true);

    setTimeout(() => {
      setAdded(false);

      if (onClose) onClose();
    }, 1200);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  if (!medicine) {
    return (
      <div className="py-10 text-center text-danger font-semibold">
        {error || 'Medicine not found.'}
      </div>
    );
  }

  const activeBatch = medicine?.batches?.[0];

  const batchNumber = activeBatch?.batch_number || 'N/A';

  const expiryDate = activeBatch?.expiry_date
    ? formatDate(activeBatch.expiry_date).split(',')[0]
    : 'N/A';

  const customerDiscount =
    loggedInUser?.details?.discount_enabled === 'YES'
      ? parseFloat(
          loggedInUser?.details?.default_discount_percentage || 0
        )
      : 0;

  const qty = parseInt(quantity) || 0;

  const unitPrice = parseFloat(medicine.wholesale_price || 0);

  const discountAmount =
    unitPrice * qty * (customerDiscount / 100);

  const finalTotal =
    unitPrice * qty - discountAmount;
    return (
  <div className="space-y-5 animate-slideup">

    {/* Header */}
    <div className="flex items-start justify-between border-b pb-4">
      <div>
        <h2 className="text-xl font-bold text-slate-800">
          {medicine.medicine_name}
        </h2>

        <p className="text-sm text-slate-500 mt-1">
          {medicine.composition}
        </p>
      </div>

      <StatusBadge status={medicine.status} />
    </div>

    {/* Two Column Layout */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

      {/* LEFT CARD */}
      <div className="rounded-xl border bg-slate-50 p-5 space-y-4">

        <div className="flex justify-between">
          <span className="text-slate-500">
            Manufacturer
          </span>

          <span className="font-semibold">
            {medicine.manufacturer}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">
            Category
          </span>

          <span className="font-semibold">
            {medicine.category}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">
            Batch
          </span>

          <span className="font-semibold font-mono">
            {batchNumber}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">
            Expiry
          </span>

          <span className="font-semibold">
            {expiryDate}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-500">
            Stock
          </span>

          <span className="font-semibold">
            {medicine.total_stock} Packs
          </span>
        </div>

      </div>

      {/* RIGHT CARD */}
      <div className="rounded-xl border bg-white p-5 shadow-sm">

        <div className="space-y-5">

          <div className="flex justify-between">
            <span className="text-slate-500">
              Wholesale Price
            </span>

            <span className="font-bold text-brand-accent">
              {formatCurrency(unitPrice)}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-slate-500">
              Customer Discount
            </span>

            <span className="font-semibold text-green-600">
              {customerDiscount}%
            </span>
          </div>

          <div>

            <label className="block text-sm font-semibold mb-2">
              Quantity
            </label>

            <div className="flex items-center border rounded-lg overflow-hidden w-fit">

              <button
                type="button"
                onClick={handleDecrement}
                disabled={medicine.total_stock === 0 || quantity <= 1}
                className="px-4 py-2 hover:bg-slate-100 disabled:opacity-50"
              >
                -
              </button>

              <input
                type="number"
                min={medicine.total_stock > 0 ? 1 : 0}
                max={medicine.total_stock}
                disabled={medicine.total_stock === 0}
                value={quantity}
                onChange={(e) =>
                  handleQuantityChange(e.target.value)
                }
                className="w-20 text-center outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />

              <button
                type="button"
                onClick={handleIncrement}
                disabled={medicine.total_stock === 0 || quantity >= medicine.total_stock}
                className="px-4 py-2 hover:bg-slate-100 disabled:opacity-50"
              >
                +
              </button>

            </div>

          </div>

          <hr />

          <div className="flex justify-between">

            <span>
              Discount
            </span>

            <strong className="text-green-600">
              -{formatCurrency(discountAmount)}
            </strong>

          </div>

          <div className="flex justify-between text-lg">

            <span className="font-bold">
              Total
            </span>

            <span className="font-bold text-brand-accent">
              {formatCurrency(finalTotal)}
            </span>

          </div>

        </div>

      </div>

    </div>
          {/* Error Message */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center text-sm font-medium text-red-600">
          {error}
        </div>
      )}

      {/* Sticky Footer */}
      <div className="sticky bottom-0 left-0 right-0 border-t bg-white pt-4 pb-2">

        <Button
          variant={
            medicine.total_stock === 0
              ? "secondary"
              : added
              ? "success"
              : "navy"
          }
          onClick={handleAddToCart}
          disabled={medicine.total_stock === 0 || added}
          className="w-full py-3 text-sm font-semibold uppercase tracking-wide"
        >
          {medicine.total_stock === 0 ? (
            "Out of Stock"
          ) : added ? (
            <span className="flex items-center justify-center gap-2">
              <Check className="h-5 w-5" />
              Added to Cart
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Add to Cart
            </span>
          )}
        </Button>

      </div>

    </div>
  );
};

export default MedicineDetails;