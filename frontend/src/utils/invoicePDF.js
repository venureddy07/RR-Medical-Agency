import { jsPDF } from 'jspdf';
import { logoBase64 } from './logoBase64.js';

// Helper to convert number to words (Indian numbering system format)
function numberToWords(num) {
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  
  num = Math.floor(num);
  if (num === 0) return 'Zero Rupees only';
  
  if (num.toString().length > 9) return 'Amount too large';
  
  let n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return ''; 
  
  let str = '';
  str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
  str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
  str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
  str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
  
  let centsStr = '';
  if (n[5] != 0) {
    centsStr = (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) + 'Rupees ';
  }
  
  str += (str != '' && centsStr != '') ? 'and ' + centsStr : centsStr;
  return str ? str.trim() + ' only' : 'Rupees only';
}

// Helper to format currency in Indian style format
function formatCurrencyVal(val) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val);
}

export const downloadInvoicePDF = (order, items, allocations, offers = []) => {
  // --- MANDATORY DETAILS VALIDATION ---
  const warnings = [];
  if (!order.business_name) warnings.push("Customer Name");
  if (!order.address) warnings.push("Billing Address");
  if (!order.phone) warnings.push("Mobile Number");
  
  const hasDL = order.drug_license_number && order.drug_license_number.trim() !== "" && order.drug_license_number.toUpperCase() !== "N/A";
  if (!hasDL) {
    warnings.push("Drug Licence Number");
  }

  const hasGST = order.gst_number && order.gst_number.trim() !== "" && order.gst_number.toUpperCase() !== "N/A";
  if (order.customer_type === 'VIP' || order.customer_type === 'PREMIUM') {
    if (!hasGST) {
      warnings.push("GST Number (Mandatory for Registered VIP/Premium Customers)");
    }
  }

  if (warnings.length > 0) {
    const confirmMessage = `WARNING: The following mandatory customer details are missing on this order:\n\n${warnings.map(w => `• ${w}`).join("\n")}\n\nDo you want to proceed and generate the bill anyway?`;
    if (!window.confirm(confirmMessage)) {
      return; // Abort PDF generation
    }
  }

  // A4 Portrait dimensions: Width: 210 mm, Height: 297 mm
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });
  
  // Set consistent base font family
  doc.setFont("helvetica", "normal");

  // Border thicknesses matching Sale_1059: Outer border = 0.20 mm, Inner grid = 0.10 mm
  const borderOuter = 0.20;
  const borderInner = 0.10;

  let y = 10;

  // 1. Tax Invoice Header Box
  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 7);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Tax Invoice", 105, y + 4.8, { align: "center" });
  y += 7;

  // Gap = 2mm
  y += 2;

  // 2. Company & Invoice metadata box
  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 26);
  doc.setLineWidth(borderInner);
  doc.line(125, y, 125, y + 26); // split company/invoice sections

  // Logo (W=18, H=18, centered vertically at Y = y + 4)
  doc.addImage(logoBase64, 'JPEG', 13, y + 4, 18, 18);

  // Company Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("RR MEDICAL AGENCY", 35, y + 5);
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Ground Floor 29/178-5B-3-A-1 S B I colony Nandyal", 35, y + 9);
  doc.text(`Phone: ${order.agency_phone || '7382104124'}`, 35, y + 13);
  doc.text(`Email: ${order.agency_email || 'rrmedicalagency24@gmail.com'}`, 75, y + 13);
  doc.text(`GSTIN: ${order.agency_gstin || '37DTSPR7371K1ZK'}`, 35, y + 17);
  doc.text(`State: ${order.agency_state || '37-Andhra Pradesh'}`, 75, y + 17);

  // Right column: Invoice details metadata
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Invoice No:", 128, y + 6);
  doc.setFont("helvetica", "bold");
  doc.text(order.invoice_number ? order.invoice_number : String(order.order_id), 148, y + 6);
  
  doc.setFont("helvetica", "normal");
  doc.text("Date:", 128, y + 12);
  doc.setFont("helvetica", "bold");
  doc.text(order.order_date ? order.order_date.split('T')[0] : 'N/A', 148, y + 12);
  
  doc.setFont("helvetica", "normal");
  doc.text("Place of Supply:", 128, y + 18);
  doc.setFont("helvetica", "bold");
  doc.text("37-Andhra Pradesh", 154, y + 18);
  y += 26;

  // Gap = 2mm
  y += 2;

  // 3. Bill To & Ship To sections
  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 28);
  doc.setLineWidth(borderInner);
  doc.line(115, y, 115, y + 28); // split divider

  // Bill To details (Width = 105 mm)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Bill To:", 12, y + 4);
  doc.text(`${order.business_name || 'N/A'}`, 12, y + 8);
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`${order.address || ''}`, 12, y + 12);
  doc.text(`Contact No: ${order.phone || 'N/A'}                  Drug license no.: ${order.drug_license_number || 'N/A'}`, 12, y + 16);
  doc.text(`GSTIN Number: ${order.gst_number || 'N/A'}`, 12, y + 20);
  doc.text(`State: ${order.state || '37-Andhra Pradesh'}`, 12, y + 24);

  // Ship To details (Width = 85 mm)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Ship To:", 117, y + 4);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  
  const shipAddress = order.shipping_address && order.shipping_address !== order.address ? order.shipping_address : `${order.address || ''}`;
  const splitShip = doc.splitTextToSize(shipAddress, 81);
  doc.text(splitShip, 117, y + 8);
  y += 28;

  // Gap = 2mm
  y += 2;

  // ============================================================
// 4. MEDICINES TABLE
// Fixed compact layout based on original Sale_1059 invoice
// ============================================================

const tableLeft = 10;
const tableRight = 200;
const tableWidth = 190;
const headerHeight = 8;

// ------------------------------------------------------------
// COLUMN POSITIONS
// ------------------------------------------------------------
//
// 10  - 16   = #
// 16  - 58   = Item Name
// 58  - 75   = Batch No
// 75  - 90   = Expiry
// 90  - 105  = Quantity
// 105 - 116  = Unit
// 116 - 132  = MRP
// 132 - 149  = Price
// 149 - 166  = Discount
// 166 - 180  = GST
// 180 - 200  = Amount
//
// TOTAL = 190mm
// ------------------------------------------------------------

const colDividers = [
  16,
  58,
  75,
  90,
  105,
  116,
  132,
  149,
  166,
  180
];


// ============================================================
// TABLE HEADER
// ============================================================

doc.setFillColor(240, 243, 246);

doc.setLineWidth(borderOuter);

// Header background
doc.rect(
  tableLeft,
  y,
  tableWidth,
  headerHeight,
  "F"
);

// Header outer border
doc.rect(
  tableLeft,
  y,
  tableWidth,
  headerHeight
);

// Column divider lines
doc.setLineWidth(borderInner);

colDividers.forEach((x) => {
  doc.line(
    x,
    y,
    x,
    y + headerHeight
  );
});


// ============================================================
// HEADER TEXT
// ============================================================

doc.setFont("helvetica", "bold");
doc.setFontSize(6.5);


// Helper for finding center of a column
const centerX = (left, right) => {
  return (left + right) / 2;
};


// # column
doc.text(
  "#",
  centerX(10, 16),
  y + 5,
  {
    align: "center"
  }
);


// Item Name
doc.text(
  "Item name",
  centerX(16, 58),
  y + 5,
  {
    align: "center"
  }
);


// Batch Number
doc.text(
  "Batch No.",
  centerX(58, 75),
  y + 5,
  {
    align: "center"
  }
);


// Expiry Date
doc.text(
  "Exp. Date",
  centerX(75, 90),
  y + 5,
  {
    align: "center"
  }
);


// Quantity
doc.text(
  "Quantity",
  centerX(90, 105),
  y + 5,
  {
    align: "center"
  }
);


// Unit
doc.text(
  "Unit",
  centerX(105, 116),
  y + 5,
  {
    align: "center"
  }
);


// ============================================================
// TWO-LINE NUMERIC HEADERS
// This prevents overlapping.
// ============================================================


// MRP
doc.text(
  "MRP",
  centerX(116, 132),
  y + 3,
  {
    align: "center"
  }
);

doc.text(
  "(Rs.)",
  centerX(116, 132),
  y + 6,
  {
    align: "center"
  }
);


// PRICE
doc.text(
  "Price/Unit",
  centerX(132, 149),
  y + 3,
  {
    align: "center"
  }
);

doc.text(
  "(Rs.)",
  centerX(132, 149),
  y + 6,
  {
    align: "center"
  }
);


// DISCOUNT
doc.text(
  "Discount",
  centerX(149, 166),
  y + 3,
  {
    align: "center"
  }
);

doc.text(
  "(Rs.)",
  centerX(149, 166),
  y + 6,
  {
    align: "center"
  }
);


// GST
doc.text(
  "GST",
  centerX(166, 180),
  y + 3,
  {
    align: "center"
  }
);

doc.text(
  "(%)",
  centerX(166, 180),
  y + 6,
  {
    align: "center"
  }
);


// AMOUNT
doc.text(
  "Amount",
  centerX(180, 200),
  y + 3,
  {
    align: "center"
  }
);

doc.text(
  "(Rs.)",
  centerX(180, 200),
  y + 6,
  {
    align: "center"
  }
);


// Restore body font
doc.setFont(
  "helvetica",
  "normal"
);

doc.setFontSize(8);

y += headerHeight;


// ============================================================
// SEPARATE PURCHASED AND COMPLIMENTARY ITEMS
// ============================================================

const purchasedItems = items.filter(
  item => item.is_complimentary !== 1
);

const complimentaryItems = items.filter(
  item => item.is_complimentary === 1
);


// ============================================================
// MEDICINE ROWS
// ============================================================

purchasedItems.forEach((item, index) => {

  // ----------------------------------------------------------
  // ALLOCATION / BATCH INFORMATION
  // ----------------------------------------------------------

  const itemAlloc = allocations.filter(
    a => a.medicine_id === item.medicine_id
  );


  // ----------------------------------------------------------
  // BATCH NUMBERS
  // One batch per line when multiple batches exist
  // ----------------------------------------------------------

  let batchLines = [];

  if (itemAlloc.length > 0) {

    batchLines = itemAlloc.map(
      a => a.batch_number || "N/A"
    );

  } else {

    batchLines = ["N/A"];

  }


  // ----------------------------------------------------------
  // EXPIRY
  // ----------------------------------------------------------

  let expiry = "N/A";

  if (
    itemAlloc.length > 0 &&
    itemAlloc[0].expiry_date
  ) {

    const expiryDate =
      itemAlloc[0].expiry_date
        .split("T")[0];

    const parts =
      expiryDate.split("-");

    if (parts.length >= 2) {

      expiry =
        `${parts[1]}/${parts[0]}`;

    }
  }


  // ----------------------------------------------------------
  // MEDICINE NAME WRAPPING
  // ----------------------------------------------------------

  doc.setFontSize(7.5);

  const medicineLines =
    doc.splitTextToSize(
      item.medicine_name || "N/A",
      38
    );


  // ----------------------------------------------------------
  // ROW HEIGHT
  // Only increase when content genuinely requires it.
  // ----------------------------------------------------------

  const maxLines = Math.max(
    medicineLines.length,
    batchLines.length
  );

  const rowHeight = Math.max(
    7,
    4 + maxLines * 2.7
  );


  // ==========================================================
  // DRAW ROW
  // ==========================================================

  doc.setLineWidth(borderOuter);

  doc.rect(
    tableLeft,
    y,
    tableWidth,
    rowHeight
  );


  // Column divider lines
  doc.setLineWidth(borderInner);

  colDividers.forEach((x) => {

    doc.line(
      x,
      y,
      x,
      y + rowHeight
    );

  });


  // ==========================================================
  // VERTICAL CENTER
  // ==========================================================

  const middleY =
    y +
    rowHeight / 2 +
    1;


  // ==========================================================
  // ROW NUMBER
  // ==========================================================

  doc.setFontSize(7.5);

  doc.text(
    String(index + 1),
    centerX(10, 16),
    middleY,
    {
      align: "center"
    }
  );


  // ==========================================================
  // MEDICINE NAME
  // ==========================================================

  const medicineStartY =
    y +
    (
      rowHeight -
      (medicineLines.length - 1) * 2.7
    ) / 2 +
    0.8;

  doc.text(
    medicineLines,
    18,
    medicineStartY
  );


  // ==========================================================
  // BATCH NUMBERS
  // ==========================================================

  doc.setFontSize(6.5);

  const batchStartY =
    y +
    (
      rowHeight -
      (batchLines.length - 1) * 2.5
    ) / 2 +
    0.8;

  doc.text(
    batchLines,
    centerX(58, 75),
    batchStartY,
    {
      align: "center"
    }
  );


  // Restore normal body size
  doc.setFontSize(7.5);


  // ==========================================================
  // EXPIRY
  // ==========================================================

  doc.text(
    expiry,
    centerX(75, 90),
    middleY,
    {
      align: "center"
    }
  );


  // ==========================================================
  // QUANTITY
  // ==========================================================

  const totalItemQty =
    parseInt(item.quantity) || 0;


  const qtyText =
    item.free_qty
      ? `${item.quantity} + ${item.free_qty}`
      : String(totalItemQty);


  doc.text(
    qtyText,
    centerX(90, 105),
    middleY,
    {
      align: "center"
    }
  );


  // ==========================================================
  // UNIT
  // ==========================================================

  doc.text(
    item.buy_by || "STP",
    centerX(105, 116),
    middleY,
    {
      align: "center"
    }
  );


  // ==========================================================
  // MRP
  // ==========================================================

  const mrpValue =
    item.mrp ||
    (
      parseFloat(item.unit_price) *
      1.25
    );


  doc.text(
    formatCurrencyVal(
      parseFloat(mrpValue)
    ),
    130,
    middleY,
    {
      align: "right"
    }
  );


  // ==========================================================
  // PRICE / UNIT
  // ==========================================================

  doc.text(
    formatCurrencyVal(
      parseFloat(
        item.unit_price || 0
      )
    ),
    147,
    middleY,
    {
      align: "right"
    }
  );


  // ==========================================================
  // DISCOUNT
  // ==========================================================

  const discAmt =
    parseFloat(
      item.discount_amount || 0
    );


  const discPct =
    parseFloat(
      item.discount_percentage || 0
    );


  doc.setFontSize(6.3);


  // Discount Amount
  doc.text(
    formatCurrencyVal(discAmt),
    164,
    middleY - 1,
    {
      align: "right"
    }
  );


  // Discount Percentage
  doc.text(
    `(${discPct.toFixed(1)}%)`,
    164,
    middleY + 1.7,
    {
      align: "right"
    }
  );


  // Restore font
  doc.setFontSize(7.5);


  // ==========================================================
  // GST
  // ==========================================================

  const gstPct =
    parseFloat(
      item.gst_percentage || 0
    );


  doc.text(
    `${gstPct.toFixed(1)}%`,
    centerX(166, 180),
    middleY,
    {
      align: "center"
    }
  );


  // ==========================================================
  // AMOUNT
  // ==========================================================

  doc.text(
    formatCurrencyVal(
      parseFloat(
        item.subtotal || 0
      )
    ),
    198,
    middleY,
    {
      align: "right"
    }
  );


  // Move to next row
  y += rowHeight;

});


// ============================================================
// TABLE TOTAL CALCULATIONS
// ============================================================

let totalQty = 0;
let totalDiscount = 0;
let totalGST = 0;
let totalAmount = 0;


purchasedItems.forEach((item) => {

  totalQty +=
    parseInt(item.quantity) || 0;

  totalDiscount +=
    parseFloat(
      item.discount_amount || 0
    );

  totalGST +=
    parseFloat(
      item.gst_amount || 0
    );

  totalAmount +=
    parseFloat(
      item.subtotal || 0
    );

});


// ============================================================
// TOTAL ROW
// ============================================================

const totalRowHeight = 7;


doc.setLineWidth(borderOuter);

doc.rect(
  tableLeft,
  y,
  tableWidth,
  totalRowHeight
);


// Divider lines
doc.setLineWidth(borderInner);

colDividers.forEach((x) => {

  doc.line(
    x,
    y,
    x,
    y + totalRowHeight
  );

});


doc.setFont(
  "helvetica",
  "bold"
);

doc.setFontSize(7.5);


// TOTAL label
doc.text(
  "Total",
  18,
  y + 4.8
);


// TOTAL quantity
doc.text(
  String(totalQty),
  centerX(90, 105),
  y + 4.8,
  {
    align: "center"
  }
);


// TOTAL discount
doc.text(
  formatCurrencyVal(
    totalDiscount
  ),
  164,
  y + 4.8,
  {
    align: "right"
  }
);


// TOTAL GST
doc.text(
  formatCurrencyVal(
    totalGST
  ),
  centerX(166, 180),
  y + 4.8,
  {
    align: "center"
  }
);


// TOTAL amount
doc.text(
  formatCurrencyVal(
    totalAmount
  ),
  198,
  y + 4.8,
  {
    align: "right"
  }
);


doc.setFont(
  "helvetica",
  "normal"
);

doc.setFontSize(8);


// Move below total row
y += totalRowHeight;

  // Gap = 2mm
  y += 2;

  // ============================================================
// 5. TOTALS BLOCK
// Compact layout based on original RR Medical Agency invoice
// ============================================================

// IMPORTANT:
// Block 4 is already correct.
// Do NOT change medicine-table calculations/layout here.
//
// This block displays:
// 1. Sub Total
// 2. Discount
// 3. GST
// 4. Calculated Total
// 5. Genuine Round Off
// 6. Final Payable
// 7. Amount in Words
// 8. Received
// 9. Balance


// ============================================================
// GET ORDER VALUES
// ============================================================

const orderSubtotal =
  parseFloat(order.subtotal || 0);

const orderDiscount =
  parseFloat(order.discount_amount || 0);

const orderGST =
  parseFloat(order.gst_amount || 0);


// ============================================================
// CALCULATE TOTAL BEFORE ROUND OFF
// ============================================================
//
// Formula:
//
// Subtotal
// - Discount
// + GST
// = Calculated Total
//
// IMPORTANT:
// Do NOT use order.total_amount to calculate round off.
// That was causing values such as -339.45.
//

const calculatedTotal =
  orderSubtotal -
  orderDiscount +
  orderGST;


// ============================================================
// REAL ROUND OFF
// ============================================================
//
// Example:
//
// 9504.60
// rounded final = 9505.00
// round off = +0.40
//
// 9504.30
// rounded final = 9504.00
// round off = -0.30
//

const finalPayable =
  Math.round(calculatedTotal);

const roundOff =
  finalPayable -
  calculatedTotal;


// Prevent JavaScript floating-point garbage
const safeRoundOff =
  Math.abs(roundOff) < 0.005
    ? 0
    : roundOff;


// ============================================================
// TOTALS ROW 1
// ============================================================

const totalsRowHeight = 12;

// Three sections:
//
// Sub Total / Discount
// GST / Round Off
// Final Total + Words

const totalsCol1 = 72;
const totalsCol2 = 124;


// Outer border
doc.setLineWidth(borderOuter);

doc.rect(
  10,
  y,
  190,
  totalsRowHeight
);


// Vertical separators
doc.setLineWidth(borderInner);

doc.line(
  totalsCol1,
  y,
  totalsCol1,
  y + totalsRowHeight
);

doc.line(
  totalsCol2,
  y,
  totalsCol2,
  y + totalsRowHeight
);


// ============================================================
// LEFT BOX
// SUBTOTAL + DISCOUNT
// ============================================================

doc.setFont(
  "helvetica",
  "bold"
);

doc.setFontSize(7.5);


doc.text(
  `Sub Total: Rs.${formatCurrencyVal(orderSubtotal)}`,
  12,
  y + 4
);


doc.setFont(
  "helvetica",
  "normal"
);

doc.setFontSize(6.8);


doc.text(
  `Discount: Rs.${formatCurrencyVal(orderDiscount)}`,
  12,
  y + 8
);


// ============================================================
// CENTER BOX
// GST + ROUND OFF
// ============================================================

doc.setFont(
  "helvetica",
  "bold"
);

doc.setFontSize(7.5);


doc.text(
  `GST: Rs.${formatCurrencyVal(orderGST)}`,
  totalsCol1 + 2,
  y + 4
);


doc.setFont(
  "helvetica",
  "normal"
);

doc.setFontSize(6.8);


// Format + or - round off
const roundOffText =
  safeRoundOff >= 0
    ? `+${formatCurrencyVal(safeRoundOff)}`
    : `-${formatCurrencyVal(Math.abs(safeRoundOff))}`;


doc.text(
  `Round Off: Rs.${roundOffText}`,
  totalsCol1 + 2,
  y + 8
);


// ============================================================
// RIGHT BOX
// FINAL TOTAL
// ============================================================

doc.setFont(
  "helvetica",
  "bold"
);

doc.setFontSize(8);


doc.text(
  `Total: Rs.${formatCurrencyVal(finalPayable)}`,
  totalsCol2 + 2,
  y + 4
);


// ============================================================
// AMOUNT IN WORDS
// ============================================================

const amountWords =
  numberToWords(finalPayable);


doc.setFont(
  "helvetica",
  "normal"
);

doc.setFontSize(5.8);


// Keep words INSIDE the Total box
const wordsLines =
  doc.splitTextToSize(
    `(${amountWords})`,
    72
  );


doc.text(
  wordsLines.slice(0, 2),
  totalsCol2 + 2,
  y + 7
);


// Move below totals row
y += totalsRowHeight;


// ============================================================
// RECEIVED / BALANCE ROW
// ============================================================

const receivedRowHeight = 7;


// If payment information contains amount paid,
// use it. Otherwise default to zero.

const receivedAmount =
  parseFloat(
    order.amount_paid ||
    order.paid_amount ||
    0
  );


const balanceAmount =
  Math.max(
    0,
    finalPayable -
    receivedAmount
  );


// Outer border
doc.setLineWidth(borderOuter);

doc.rect(
  10,
  y,
  190,
  receivedRowHeight
);


// Center divider
doc.setLineWidth(borderInner);

doc.line(
  105,
  y,
  105,
  y + receivedRowHeight
);


// ============================================================
// RECEIVED
// ============================================================

doc.setFont(
  "helvetica",
  "bold"
);

doc.setFontSize(7.5);


doc.text(
  `Received: Rs.${formatCurrencyVal(receivedAmount)}`,
  12,
  y + 4.6
);


// ============================================================
// BALANCE
// ============================================================

doc.text(
  `Balance: Rs.${formatCurrencyVal(balanceAmount)}`,
  108,
  y + 4.6
);


// Restore normal font
doc.setFont(
  "helvetica",
  "normal"
);

doc.setFontSize(8);


// Move below Received / Balance
y += receivedRowHeight;


// ============================================================
// SMALL GAP BEFORE PAYMENT MODE
// ============================================================



  // Gap = 2mm
  y += 2;

  // 6. Payment Mode Row (Height = 6mm)
  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Payment Mode: ${order.payment_method || 'Credit'}`, 12, y + 4.2);
  y += 6;

  // Gap = 2mm
  y += 2;

  // 7. Bank Details Box (Height = 22mm)
  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Bank Name: KOTAK MAHINDRA BANK LIMITED, NANDYAL", 12, y + 5);
  doc.text("Bank Account No.: 9505684814", 12, y + 9);
  doc.text("IFSC code: KKBK0007859", 12, y + 13);
  doc.text("Account Holder's Name: RR MEDICAL AGENCIES", 12, y + 17);
  y += 22;

  // Gap = 2mm
  y += 2;

  // 8. Terms And Conditions Box (Height = 12mm)
  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Terms And Conditions:", 12, y + 4.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Thanks for doing business with us!", 12, y + 8.5);
  y += 12;

  // --- END OF DOCUMENT CONTENT ---
  // No full-height signatures, no bottom page boundaries, no vertical borders extending to the bottom of A4.

  // Save/Download Action
  doc.save(`Invoice_ORD${order.order_id}.pdf`);
};

export default downloadInvoicePDF;
