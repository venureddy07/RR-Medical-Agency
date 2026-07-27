import orderCalculationService from '../services/orderCalculationService.js';

function runVerification() {
  console.log("==================================================");
  console.log("   RR MEDICAL AGENCY - DISCOUNT CALCULATION TEST  ");
  console.log("==================================================\n");

  // Mock order items that total to ₹50,000
  // e.g., 500 units of Medicine A at ₹100 wholesale price, with 12% GST
  const mockItems = [
    {
      medicine_name: "Test Medicine A",
      wholesale_price: 100.00,
      quantity: 500,
      gst_percentage: 12.00
    }
  ];

  const discountPercentage = 10.00; // 10%

  console.log(`Calculating for:`);
  console.log(`- Subtotal: ₹${mockItems[0].wholesale_price * mockItems[0].quantity}`);
  console.log(`- Discount: ${discountPercentage}%`);
  console.log(`- GST Tax Rate: ${mockItems[0].gst_percentage}%\n`);

  const result = orderCalculationService.calculateOrder(mockItems, discountPercentage);

  console.log("Calculation Result:");
  console.log(`- Subtotal:             ₹${result.subtotal}`);
  console.log(`- Discount Percentage:  ${result.discount_percentage}%`);
  console.log(`- Discount Amount:      ₹${result.discount_amount}`);
  console.log(`- Taxable Subtotal:     ₹${result.subtotal - result.discount_amount}`);
  console.log(`- GST Amount (12%):     ₹${result.gst_amount}`);
  console.log(`- Grand Total:          ₹${result.total_amount}\n`);

  // Assertions
  const expectedSubtotal = 50000.00;
  const expectedDiscountAmount = 5000.00;
  const expectedTaxableSubtotal = 45000.00;
  const expectedGstAmount = 5400.00;
  const expectedTotalAmount = 50400.00;

  let passed = true;

  if (result.subtotal !== expectedSubtotal) {
    console.error(`[FAIL] Expected subtotal ₹${expectedSubtotal}, got ₹${result.subtotal}`);
    passed = false;
  } else {
    console.log(`[PASS] Subtotal is correct: ₹${result.subtotal}`);
  }

  if (result.discount_amount !== expectedDiscountAmount) {
    console.error(`[FAIL] Expected discount amount ₹${expectedDiscountAmount}, got ₹${result.discount_amount}`);
    passed = false;
  } else {
    console.log(`[PASS] Discount Amount is correct: ₹${result.discount_amount}`);
  }

  const actualTaxable = result.subtotal - result.discount_amount;
  if (actualTaxable !== expectedTaxableSubtotal) {
    console.error(`[FAIL] Expected taxable subtotal ₹${expectedTaxableSubtotal}, got ₹${actualTaxable}`);
    passed = false;
  } else {
    console.log(`[PASS] Taxable Subtotal is correct: ₹${actualTaxable}`);
  }

  if (result.gst_amount !== expectedGstAmount) {
    console.error(`[FAIL] Expected GST amount ₹${expectedGstAmount}, got ₹${result.gst_amount}`);
    passed = false;
  } else {
    console.log(`[PASS] GST Amount is correct: ₹${result.gst_amount}`);
  }

  if (result.total_amount !== expectedTotalAmount) {
    console.error(`[FAIL] Expected total amount ₹${expectedTotalAmount}, got ₹${result.total_amount}`);
    passed = false;
  } else {
    console.log(`[PASS] Grand Total is correct: ₹${result.total_amount}`);
  }

  console.log("\n==================================================");
  if (passed) {
    console.log("   VERIFICATION PASSED SUCCESSFULLY!");
    process.exit(0);
  } else {
    console.log("   VERIFICATION FAILED!");
    process.exit(1);
  }
}

runVerification();
