/**
 * Order Calculation Service.
 * Isolates and manages all financial calculations for B2B orders:
 * - Subtotal (based on item wholesale prices and quantities)
 * - Discount (applied to subtotal before tax)
 * - GST (calculated on the discounted taxable subtotal, per item's GST percentage)
 * - Grand Total (Taxable Subtotal + GST)
 * 
 * Source of truth for backend order calculations.
 */
export const orderCalculationService = {
  /**
   * Calculates order totals based on items and a discount percentage.
   * 
   * @param {Array} items - List of items, each having: { wholesale_price, quantity, gst_percentage }
   * @param {number} discountPercentage - Discount percentage to apply (0 to 100)
   * @returns {object} Calculated totals: { subtotal, discount_amount, gst_amount, total_amount, items: [...] }
   */
  calculateOrder(items, discountPercentage = 0) {
    const pct = parseFloat(discountPercentage) || 0;
    if (pct < 0 || pct > 100) {
      throw new Error('Discount percentage must be between 0 and 100.');
    }

    let subtotal = 0;
    let gstAmount = 0;
    const calculatedItems = [];

    // Calculate subtotal and item-level details
    for (const item of items) {
      const qty = parseInt(item.quantity) || 0;
      const price = parseFloat(item.wholesale_price) || 0;
      const itemSubtotal = qty * price;
      subtotal += itemSubtotal;

      // Pro-rata discount for this item to determine taxable value
      const itemDiscountAmount = itemSubtotal * (pct / 100);
      const itemTaxableSubtotal = itemSubtotal - itemDiscountAmount;

      // GST on discounted taxable amount
      const gstPct = parseFloat(item.gst_percentage) || 0;
      const itemGstAmount = itemTaxableSubtotal * (gstPct / 100);
      gstAmount += itemGstAmount;

      calculatedItems.push({
        ...item,
        subtotal: itemSubtotal,
        discount_amount: itemDiscountAmount,
        taxable_subtotal: itemTaxableSubtotal,
        gst_amount: itemGstAmount
      });
    }

    // Grand totals calculation
    const discountAmount = subtotal * (pct / 100);
    const totalAmount = (subtotal - discountAmount) + gstAmount;

    // Round everything to 2 decimal places to avoid floating point errors
    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      discount_percentage: parseFloat(pct.toFixed(2)),
      discount_amount: parseFloat(discountAmount.toFixed(2)),
      gst_amount: parseFloat(gstAmount.toFixed(2)),
      total_amount: parseFloat(totalAmount.toFixed(2)),
      items: calculatedItems.map(item => ({
        ...item,
        subtotal: parseFloat(item.subtotal.toFixed(2)),
        discount_amount: parseFloat(item.discount_amount.toFixed(2)),
        taxable_subtotal: parseFloat(item.taxable_subtotal.toFixed(2)),
        gst_amount: parseFloat(item.gst_amount.toFixed(2))
      }))
    };
  }
};

export default orderCalculationService;
