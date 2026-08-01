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
// ============================================================
// PAYMENT INVOICE COMPATIBILITY FUNCTION
// Keeps AdminPaymentsPage existing import working.
// DO NOT REMOVE.
// ============================================================

// ============================================================
// PAYMENT BILL PDF
// Shows overall invoice/payment position
// ============================================================

export const downloadInvoicePDF = (invoice) => {

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const borderOuter = 0.20;
  const borderInner = 0.10;

  const invoiceAmount = parseFloat(invoice.total_amount || 0);
  const totalPaid = parseFloat(invoice.paid_amount || 0);
  const balance = Math.max(
    0,
    parseFloat(invoice.balance_amount || 0)
  );

  const status =
    balance <= 0.009
      ? "PAID IN FULL"
      : totalPaid > 0
        ? "PARTIALLY PAID"
        : "UNPAID";

  const formatDate = (value) => {
    if (!value) return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value).split("T")[0];
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  };

  let y = 10;


  // ============================================================
  // TITLE
  // ============================================================

  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 7);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);

  doc.text(
    "PAYMENT BILL",
    105,
    y + 4.8,
    { align: "center" }
  );

  y += 9;


  // ============================================================
  // COMPANY HEADER
  // ============================================================

  const companyHeight = 30;

  doc.rect(10, y, 190, companyHeight);

  doc.setLineWidth(borderInner);
  doc.line(125, y, 125, y + companyHeight);


  // Logo
  doc.addImage(
    logoBase64,
    "JPEG",
    13,
    y + 6,
    18,
    18
  );


  // Company
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);

  doc.text(
    "RR MEDICAL AGENCY",
    35,
    y + 6
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  doc.text(
    "Ground Floor 29/178-5B-3-A-1",
    35,
    y + 10
  );

  doc.text(
    "S B I Colony, Nandyal",
    35,
    y + 14
  );

  doc.text(
    "Phone: 7382104124",
    35,
    y + 18
  );

  doc.text(
    "Email: rrmedicalagency24@gmail.com",
    35,
    y + 22
  );

  doc.text(
    "GSTIN: 37DTSPR7371K1ZK",
    35,
    y + 26
  );


  // Right side bill information
  doc.setFontSize(8);

  doc.text(
    `Invoice Ref: ${invoice.invoice_number || "N/A"}`,
    128,
    y + 6
  );

  doc.text(
    `Order Ref: #${invoice.order_id || "N/A"}`,
    128,
    y + 11
  );

  doc.text(
    `Invoice Date: ${formatDate(invoice.invoice_date)}`,
    128,
    y + 16
  );

  doc.setFont("helvetica", "bold");

  doc.text(
    `Status: ${status}`,
    128,
    y + 22
  );

  y += companyHeight + 2;


  // ============================================================
  // CUSTOMER DETAILS
  // ============================================================

  const customerHeight = 31;

  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, customerHeight);

  doc.setLineWidth(borderInner);
  doc.line(125, y, 125, y + customerHeight);


  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);

  doc.text(
    "CUSTOMER DETAILS",
    12,
    y + 5
  );

  doc.setFontSize(9);

  doc.text(
    String(invoice.business_name || "N/A"),
    12,
    y + 10
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  doc.text(
    `Customer ID: #C-${invoice.customer_id || "N/A"}`,
    12,
    y + 14
  );

  doc.text(
    `Contact: ${invoice.contact_person || invoice.customer_name || "N/A"}`,
    12,
    y + 18
  );

  const addressLines = doc.splitTextToSize(
    `Address: ${invoice.address || "N/A"}`,
    108
  );

  doc.text(
    addressLines.slice(0, 2),
    12,
    y + 22
  );


  // Right customer details
  doc.text(
    `Mobile: ${invoice.phone || "N/A"}`,
    128,
    y + 6
  );

  doc.text(
    `Email: ${invoice.email || "N/A"}`,
    128,
    y + 11
  );

  doc.text(
    `GSTIN: ${invoice.gst_number || "N/A"}`,
    128,
    y + 16
  );

  doc.text(
    `Drug Licence: ${invoice.drug_license_number || "N/A"}`,
    128,
    y + 21
  );

  doc.text(
    `State: ${invoice.state || "37-Andhra Pradesh"}`,
    128,
    y + 26
  );

  y += customerHeight + 2;


  // ============================================================
  // PAYMENT POSITION TABLE
  // ============================================================

  const tableHeight = 9;

  doc.setFillColor(240, 243, 246);

  doc.rect(
    10,
    y,
    190,
    tableHeight,
    "F"
  );

  doc.rect(
    10,
    y,
    190,
    tableHeight
  );

  doc.setLineWidth(borderInner);

  doc.line(70, y, 70, y + tableHeight);
  doc.line(113, y, 113, y + tableHeight);
  doc.line(156, y, 156, y + tableHeight);


  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);

  doc.text(
    "Description",
    40,
    y + 5.5,
    { align: "center" }
  );

  doc.text(
    "Invoice Amount (Rs.)",
    91.5,
    y + 5.5,
    { align: "center" }
  );

  doc.text(
    "Total Paid (Rs.)",
    134.5,
    y + 5.5,
    { align: "center" }
  );

  doc.text(
    "Balance (Rs.)",
    178,
    y + 5.5,
    { align: "center" }
  );

  y += tableHeight;


  // Data row
  doc.rect(
    10,
    y,
    190,
    tableHeight
  );

  doc.line(70, y, 70, y + tableHeight);
  doc.line(113, y, 113, y + tableHeight);
  doc.line(156, y, 156, y + tableHeight);


  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  doc.text(
    `Order #${invoice.order_id || "N/A"}`,
    12,
    y + 5.5
  );

  doc.text(
    formatCurrencyVal(invoiceAmount),
    110,
    y + 5.5,
    { align: "right" }
  );

  doc.text(
    formatCurrencyVal(totalPaid),
    153,
    y + 5.5,
    { align: "right" }
  );

  doc.setFont("helvetica", "bold");

  doc.text(
    formatCurrencyVal(balance),
    197,
    y + 5.5,
    { align: "right" }
  );

  y += tableHeight + 2;


  // ============================================================
  // FINANCIAL SUMMARY
  // ============================================================

  const summaryHeight = 24;

  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, summaryHeight);

  doc.setLineWidth(borderInner);
  doc.line(120, y, 120, y + summaryHeight);


  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);

  doc.text(
    "PAYMENT SUMMARY",
    12,
    y + 5
  );


  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  doc.text(
    "Original Invoice Amount:",
    12,
    y + 11
  );

  doc.text(
    `Rs.${formatCurrencyVal(invoiceAmount)}`,
    75,
    y + 11,
    { align: "right" }
  );


  doc.text(
    "Total Amount Paid:",
    12,
    y + 16
  );

  doc.text(
    `Rs.${formatCurrencyVal(totalPaid)}`,
    75,
    y + 16,
    { align: "right" }
  );


  // Balance
  doc.setFont("helvetica", "bold");

  doc.text(
    "REMAINING BALANCE",
    123,
    y + 6
  );

  doc.setFontSize(12);

  doc.text(
    `Rs.${formatCurrencyVal(balance)}`,
    160,
    y + 14,
    { align: "center" }
  );

  doc.setFontSize(8);

  doc.text(
    status,
    160,
    y + 20,
    { align: "center" }
  );

  y += summaryHeight + 2;


  // ============================================================
  // BANK DETAILS
  // ============================================================

  const bankHeight = 22;

  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, bankHeight);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);

  doc.text(
    "BANK DETAILS",
    12,
    y + 4
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  doc.text(
    "Bank Name: KOTAK MAHINDRA BANK LIMITED, NANDYAL",
    12,
    y + 9
  );

  doc.text(
    "Bank Account No.: 9505684814",
    12,
    y + 14
  );

  doc.text(
    "IFSC Code: KKBK0007859",
    12,
    y + 19
  );

  doc.text(
    "Account Holder: RR MEDICAL AGENCIES",
    105,
    y + 14
  );

  y += bankHeight + 2;


  // ============================================================
  // NOTE
  // ============================================================

  doc.setLineWidth(borderOuter);
  doc.rect(10, y, 190, 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);

  doc.text(
    "Note:",
    12,
    y + 4
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  doc.text(
    "This statement shows the payment position against the referenced invoice.",
    12,
    y + 8
  );


  // ============================================================
  // SAVE
  // ============================================================

  doc.save(
    `Payment_Bill_${invoice.invoice_number || invoice.order_id || "RRMA"}.pdf`
  );
};

// Original downloadInvoicePDF used in the Payments Page
export const downloadReceiptPDF = (invoice, payment) => {

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  doc.setFont("helvetica", "normal");

  const borderOuter = 0.20;
  const borderInner = 0.10;

  const formatDate = (dateValue) => {
    if (!dateValue) return "N/A";

    try {
      const date = new Date(dateValue);

      if (Number.isNaN(date.getTime())) {
        return String(dateValue).split("T")[0];
      }

      return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      });
    } catch {
      return String(dateValue).split("T")[0];
    }
  };

  const invoiceAmount =
    parseFloat(invoice.total_amount || 0);

  const currentPayment =
    parseFloat(payment.amount || 0);

  const totalPaidToDate =
    parseFloat(invoice.paid_amount || 0);

  const previousPaid =
    Math.max(
      0,
      totalPaidToDate - currentPayment
    );

  const remainingBalance =
    Math.max(
      0,
      parseFloat(invoice.balance_amount || 0)
    );

  const isFullPaid =
    remainingBalance <= 0.009;

  const paymentStatusText =
    isFullPaid
      ? "PAID IN FULL"
      : "PARTIALLY PAID";

  const receiptNumber =
    `REC-${String(
      payment.payment_id ||
      payment.id ||
      ""
    ).padStart(6, "0")}`;

  const paymentDate =
    formatDate(payment.payment_date);

  let y = 10;


  // ============================================================
  // 1. TITLE
  // ============================================================

  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    7
  );

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(10);

  doc.text(
    "PAYMENT RECEIPT",
    105,
    y + 4.8,
    {
      align: "center"
    }
  );

  y += 7;

  y += 2;


  // ============================================================
  // 2. COMPANY HEADER
  // ============================================================

  const companyHeight = 30;

  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    companyHeight
  );

  doc.setLineWidth(borderInner);

  doc.line(
    125,
    y,
    125,
    y + companyHeight
  );


  // LOGO
  doc.addImage(
    logoBase64,
    "JPEG",
    13,
    y + 6,
    18,
    18
  );


  // ============================================================
  // COMPANY DETAILS
  // ============================================================

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(11);

  doc.text(
    "RR MEDICAL AGENCY",
    35,
    y + 6
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);

  doc.text(
    "Ground Floor 29/178-5B-3-A-1",
    35,
    y + 10
  );

  doc.text(
    "S B I Colony, Nandyal",
    35,
    y + 14
  );

  doc.text(
    "Phone: 7382104124",
    35,
    y + 18
  );

  doc.text(
    "Email: rrmedicalagency24@gmail.com",
    70,
    y + 18
  );

  doc.text(
    "GSTIN: 37DTSPR7371K1ZK",
    35,
    y + 22
  );

  doc.text(
    "State: 37-Andhra Pradesh",
    70,
    y + 22
  );


  // ============================================================
  // RECEIPT INFORMATION — RIGHT SIDE
  // ============================================================

  doc.setFontSize(8);

  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.text(
    "Receipt No:",
    128,
    y + 5
  );

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.text(
    receiptNumber,
    151,
    y + 5
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.text(
    "Payment Date:",
    128,
    y + 10
  );

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.text(
    paymentDate,
    151,
    y + 10
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.text(
    "Invoice Ref:",
    128,
    y + 15
  );

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.text(
    String(
      invoice.invoice_number || "N/A"
    ),
    151,
    y + 15
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.text(
    "Order Ref:",
    128,
    y + 20
  );

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.text(
    `#${invoice.order_id || "N/A"}`,
    151,
    y + 20
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.text(
    "Status:",
    128,
    y + 25
  );

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.text(
    paymentStatusText,
    151,
    y + 25
  );


  y += companyHeight;

  y += 2;


  // ============================================================
  // 3. RECEIVED FROM
  // ============================================================

  const customerHeight = 34;

  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    customerHeight
  );

  doc.setLineWidth(borderInner);

  doc.line(
    125,
    y,
    125,
    y + customerHeight
  );


  // LEFT SIDE
  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8.5);

  doc.text(
    "RECEIVED FROM:",
    12,
    y + 5
  );


  doc.setFontSize(9);

  doc.text(
    String(
      invoice.business_name ||
      "N/A"
    ),
    12,
    y + 10
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);


  doc.text(
    `Customer ID: #C-${invoice.customer_id || "N/A"}`,
    12,
    y + 14
  );


  doc.text(
    `Owner / Contact: ${invoice.contact_person || invoice.customer_name || "N/A"}`,
    12,
    y + 18
  );


  const addressLines =
    doc.splitTextToSize(
      `Address: ${invoice.address || "N/A"}`,
      108
    );


  doc.text(
    addressLines.slice(0, 2),
    12,
    y + 22
  );


  // RIGHT SIDE
  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8);

  doc.text(
    "CUSTOMER DETAILS",
    128,
    y + 5
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.3);


  doc.text(
    `Mobile: ${invoice.phone || "N/A"}`,
    128,
    y + 10
  );


  doc.text(
    `Email: ${invoice.email || "N/A"}`,
    128,
    y + 14
  );


  doc.text(
    `GSTIN: ${invoice.gst_number || "N/A"}`,
    128,
    y + 18
  );


  doc.text(
    `Drug Licence: ${invoice.drug_license_number || "N/A"}`,
    128,
    y + 22
  );


  doc.text(
    `State: ${invoice.state || "37-Andhra Pradesh"}`,
    128,
    y + 26
  );


  y += customerHeight;

  y += 2;


  // ============================================================
  // 4. PAYMENT TABLE
  // ============================================================

  const tableLeft = 10;
  const tableWidth = 190;
  const headerHeight = 8;

  /*
      Description      10 - 70
      Invoice Amount   70 - 103
      Previous Paid   103 - 135
      Paid Now        135 - 167
      Balance         167 - 200
  */

  const paymentColumns = [
    70,
    103,
    135,
    167
  ];


  // HEADER
  doc.setFillColor(
    240,
    243,
    246
  );

  doc.setLineWidth(borderOuter);

  doc.rect(
    tableLeft,
    y,
    tableWidth,
    headerHeight,
    "F"
  );

  doc.rect(
    tableLeft,
    y,
    tableWidth,
    headerHeight
  );


  doc.setLineWidth(borderInner);

  paymentColumns.forEach(
    x => {
      doc.line(
        x,
        y,
        x,
        y + headerHeight
      );
    }
  );


  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(6.7);


  doc.text(
    "Description",
    40,
    y + 5,
    {
      align: "center"
    }
  );


  doc.text(
    "Invoice Amount",
    86.5,
    y + 3
  );

  doc.text(
    "(Rs.)",
    86.5,
    y + 6,
    {
      align: "center"
    }
  );


  doc.text(
    "Previous Paid",
    119,
    y + 3,
    {
      align: "center"
    }
  );

  doc.text(
    "(Rs.)",
    119,
    y + 6,
    {
      align: "center"
    }
  );


  doc.text(
    "Paid Now",
    151,
    y + 3,
    {
      align: "center"
    }
  );

  doc.text(
    "(Rs.)",
    151,
    y + 6,
    {
      align: "center"
    }
  );


  doc.text(
    "Balance",
    183.5,
    y + 3,
    {
      align: "center"
    }
  );

  doc.text(
    "(Rs.)",
    183.5,
    y + 6,
    {
      align: "center"
    }
  );


  y += headerHeight;


  // ============================================================
  // PAYMENT TABLE DATA ROW
  // ============================================================

  const dataRowHeight = 8;


  doc.setLineWidth(borderOuter);

  doc.rect(
    tableLeft,
    y,
    tableWidth,
    dataRowHeight
  );


  doc.setLineWidth(borderInner);

  paymentColumns.forEach(
    x => {
      doc.line(
        x,
        y,
        x,
        y + dataRowHeight
      );
    }
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);


  doc.text(
    `Payment received for Order #${invoice.order_id || "N/A"}`,
    12,
    y + 5
  );


  doc.text(
    formatCurrencyVal(invoiceAmount),
    101,
    y + 5,
    {
      align: "right"
    }
  );


  doc.text(
    formatCurrencyVal(previousPaid),
    133,
    y + 5,
    {
      align: "right"
    }
  );


  doc.setFont(
    "helvetica",
    "bold"
  );


  doc.text(
    formatCurrencyVal(currentPayment),
    165,
    y + 5,
    {
      align: "right"
    }
  );


  doc.setFont(
    "helvetica",
    "normal"
  );


  doc.text(
    formatCurrencyVal(remainingBalance),
    198,
    y + 5,
    {
      align: "right"
    }
  );


  y += dataRowHeight;

  y += 2;


  // ============================================================
  // 5. PAYMENT SUMMARY
  // ============================================================

  const summaryHeight = 26;


  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    summaryHeight
  );


  // Vertical split
  doc.setLineWidth(borderInner);

  doc.line(
    120,
    y,
    120,
    y + summaryHeight
  );


  // ============================================================
  // LEFT — PAYMENT VALUES
  // ============================================================

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8);

  doc.text(
    "PAYMENT SUMMARY",
    12,
    y + 5
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);


  doc.text(
    "Invoice Amount:",
    12,
    y + 10
  );

  doc.text(
    `Rs.${formatCurrencyVal(invoiceAmount)}`,
    70,
    y + 10,
    {
      align: "right"
    }
  );


  doc.text(
    "Previous Paid:",
    12,
    y + 14
  );

  doc.text(
    `Rs.${formatCurrencyVal(previousPaid)}`,
    70,
    y + 14,
    {
      align: "right"
    }
  );


  doc.setFont(
    "helvetica",
    "bold"
  );


  doc.text(
    "Amount Received Now:",
    12,
    y + 18
  );

  doc.text(
    `Rs.${formatCurrencyVal(currentPayment)}`,
    70,
    y + 18,
    {
      align: "right"
    }
  );


  doc.setFont(
    "helvetica",
    "normal"
  );


  doc.text(
    "Total Paid To Date:",
    12,
    y + 22
  );

  doc.text(
    `Rs.${formatCurrencyVal(totalPaidToDate)}`,
    70,
    y + 22,
    {
      align: "right"
    }
  );


  // ============================================================
  // RIGHT — BALANCE / STATUS
  // ============================================================

  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8);

  doc.text(
    "PAYMENT STATUS",
    123,
    y + 5
  );


  doc.setFontSize(10);

  doc.text(
    paymentStatusText,
    160,
    y + 11,
    {
      align: "center"
    }
  );


  doc.setFontSize(8);

  doc.text(
    "Remaining Balance",
    123,
    y + 17
  );


  doc.setFontSize(11);

  doc.text(
    `Rs.${formatCurrencyVal(remainingBalance)}`,
    160,
    y + 23,
    {
      align: "center"
    }
  );


  y += summaryHeight;

  y += 2;


  // ============================================================
  // 6. AMOUNT RECEIVED IN WORDS
  // ============================================================

  const wordsHeight = 10;


  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    wordsHeight
  );


  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(7.5);


  doc.text(
    "Amount Received in Words:",
    12,
    y + 4
  );


  const amountWords =
    numberToWords(
      Math.round(currentPayment)
    );


  doc.setFont(
    "helvetica",
    "normal"
  );


  const wordLines =
    doc.splitTextToSize(
      amountWords,
      140
    );


  doc.text(
    wordLines.slice(0, 2),
    50,
    y + 4
  );


  y += wordsHeight;

  y += 2;


  // ============================================================
  // 7. PAYMENT DETAILS
  // ============================================================

  const detailsHeight = 14;


  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    detailsHeight
  );


  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8);

  doc.text(
    "PAYMENT DETAILS",
    12,
    y + 4
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);


  doc.text(
    `Payment Method: ${payment.payment_method || "N/A"}`,
    12,
    y + 9
  );


  doc.text(
    `Transaction Reference: ${payment.transaction_reference || "N/A"}`,
    72,
    y + 9
  );


  doc.text(
    `Payment Date: ${paymentDate}`,
    150,
    y + 9
  );


  y += detailsHeight;

  y += 2;


  // ============================================================
  // 8. BANK DETAILS
  // ============================================================

  const bankHeight = 22;


  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    bankHeight
  );


  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8);

  doc.text(
    "BANK DETAILS",
    12,
    y + 4
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);


  doc.text(
    "Bank Name: KOTAK MAHINDRA BANK LIMITED, NANDYAL",
    12,
    y + 8
  );


  doc.text(
    "Bank Account No.: 9505684814",
    12,
    y + 12
  );


  doc.text(
    "IFSC Code: KKBK0007859",
    12,
    y + 16
  );


  doc.text(
    "Account Holder's Name: RR MEDICAL AGENCIES",
    90,
    y + 12
  );


  y += bankHeight;

  y += 2;


  // ============================================================
  // 9. TERMS & CONDITIONS
  // ============================================================

  const termsHeight = 12;


  doc.setLineWidth(borderOuter);

  doc.rect(
    10,
    y,
    190,
    termsHeight
  );


  doc.setFont(
    "helvetica",
    "bold"
  );

  doc.setFontSize(8);

  doc.text(
    "Terms And Conditions:",
    12,
    y + 4
  );


  doc.setFont(
    "helvetica",
    "normal"
  );

  doc.setFontSize(7.5);


  doc.text(
    "Thank you for your payment and continued business with us.",
    12,
    y + 8
  );


  // ============================================================
  // SAVE
  // ============================================================

  doc.save(
    `Payment_Receipt_${receiptNumber}.pdf`
  );
};