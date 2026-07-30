import React, { createContext, useState, useEffect } from 'react';

export const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);

  // Load cart from local storage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem('rrmedical_cart');
    if (savedCart) {
      try {
        setCartItems(JSON.parse(savedCart));
      } catch (e) {
        console.error("Failed to parse cart storage", e);
      }
    }
  }, []);

  // Save cart to local storage whenever it changes
  const saveCart = (items) => {
    setCartItems(items);
    localStorage.setItem('rrmedical_cart', JSON.stringify(items));
  };

  const addToCart = (medicine, quantity, buyBy = 'PACK') => {
    const isStrip = buyBy === 'STRIP';
    const packSize = parseInt(medicine.pack_size) || 20;
    const maxQty = isStrip ? (medicine.total_stock || 0) : Math.floor((medicine.total_stock || 0) / packSize);
    
    if (maxQty === 0 && !isStrip) {
      return;
    }

    const qtyToAdd = Math.min(Math.max(parseInt(quantity) || 1, 1), maxQty);

    const existingIndex = cartItems.findIndex(item => item.medicine_id === medicine.medicine_id && item.buy_by === buyBy);
    let newCart = [...cartItems];

    const price = isStrip ? parseFloat(medicine.selling_price_strip) : parseFloat(medicine.wholesale_price);

    if (existingIndex > -1) {
      const newQty = Math.min(newCart[existingIndex].quantity + qtyToAdd, maxQty);
      newCart[existingIndex].quantity = newQty;
    } else {
      newCart.push({
        medicine_id: medicine.medicine_id,
        medicine_name: medicine.medicine_name,
        brand_name: medicine.brand_name,
        pack_type: medicine.pack_type,
        wholesale_price: price,
        gst_percentage: parseFloat(medicine.gst_percentage || 12.00),
        total_stock: medicine.total_stock,
        pack_size: packSize,
        buy_by: buyBy,
        quantity: qtyToAdd
      });
    }

    saveCart(newCart);
  };

  const updateQuantity = (medicineId, buyBy, quantity) => {
    const item = cartItems.find(i => i.medicine_id === medicineId && i.buy_by === buyBy);
    if (!item) return;

    const isStrip = buyBy === 'STRIP';
    const packSize = parseInt(item.pack_size) || 20;
    const maxQty = isStrip ? (item.total_stock || 0) : Math.floor((item.total_stock || 0) / packSize);
    const qtyToSet = Math.min(Math.max(parseInt(quantity) || 1, 1), maxQty);

    const newCart = cartItems.map(i => 
      (i.medicine_id === medicineId && i.buy_by === buyBy) ? { ...i, quantity: qtyToSet } : i
    );
    saveCart(newCart);
  };

  const removeFromCart = (medicineId, buyBy) => {
    const newCart = cartItems.filter(item => !(item.medicine_id === medicineId && item.buy_by === buyBy));
    saveCart(newCart);
  };

  const clearCart = () => {
    saveCart([]);
  };

  // Calculate totals
  const subtotal = cartItems.reduce((sum, item) => sum + (item.wholesale_price * item.quantity), 0);
  const gstAmount = cartItems.reduce((sum, item) => sum + (item.wholesale_price * item.quantity * (item.gst_percentage / 100)), 0);
  const total = subtotal + gstAmount;
  const itemCount = cartItems.length;
  const totalQty = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      cartSummary: {
        subtotal: parseFloat(subtotal.toFixed(2)),
        gstAmount: parseFloat(gstAmount.toFixed(2)),
        total: parseFloat(total.toFixed(2)),
        itemCount,
        totalQty
      }
    }}>
      {children}
    </CartContext.Provider>
  );
};
export default CartContext;
