import { jsPDF } from 'jspdf';

export const downloadInvoicePDF = (order, items, allocations) => {
  const doc = new jsPDF();

  // Color palette definitions
  const navyColor = [15, 23, 42]; // #0F172A (Text Slate-900 / Brand Navy)
  const grayColor = [100, 116, 139]; // #64748B (Text Slate-500)

  // Title / Header
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("RR MEDICAL AGENCY", 14, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.text("Wholesale Medical Distribution & Logistics Solutions", 14, 25);

  // Divider Line
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.5);
  doc.line(14, 28, 196, 28);

  // Customer Details Column (Left)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.text("CUSTOMER DETAILS", 14, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Business Name: ${order.business_name || 'N/A'}`, 14, 42);
  doc.text(`Owner Name: ${order.contact_person || 'N/A'}`, 14, 47);
  doc.text(`Customer ID: #C-${order.customer_id || 'N/A'}`, 14, 52);
  doc.text(`GST Number: ${order.gst_number || 'N/A'}`, 14, 57);
  doc.text(`Drug License: ${order.drug_license_number || 'N/A'}`, 14, 62);
  doc.text(`Phone: ${order.phone || 'N/A'}`, 14, 67);
  doc.text(`Email: ${order.email || 'N/A'}`, 14, 72);
  
  // Wrap and print address
  const fullAddress = `${order.address || ''}, ${order.city || ''}, ${order.state || ''} - ${order.pin_code || ''}`;
  const splitAddress = doc.splitTextToSize(`Delivery Address: ${fullAddress}`, 80);
  doc.text(splitAddress, 14, 77);

  // Invoice Metadata Column (Right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("INVOICE METADATA", 110, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Invoice Number: INV-ORD-${order.order_id}`, 110, 42);
  doc.text(`Order ID: #${order.order_id}`, 110, 47);
  doc.text(`Order Date: ${order.order_date ? order.order_date.split('T')[0] : 'N/A'}`, 110, 52);
  doc.text(`Order Time: ${order.order_date ? order.order_date.split('T')[1]?.substring(0, 5) : 'N/A'}`, 110, 57);
  doc.text(`Approval Date: ${order.approved_at ? order.approved_at.split('T')[0] : 'N/A'}`, 110, 62);
  doc.text(`Invoice Generated: ${new Date().toLocaleDateString()}`, 110, 67);
  doc.text(`Payment Method: ${order.payment_method || 'Wholesale Invoice Credit'}`, 110, 72);
  doc.text(`Payment Status: ${order.status === 'DELIVERED' ? 'Settled' : 'Pending'}`, 110, 77);

  // Line Items Table Header
  let y = 95;
  doc.setFillColor(248, 250, 252); // slate-50 background for header
  doc.rect(14, y, 182, 8, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.text("Medicine Name", 16, y + 5.5);
  doc.text("Batch Number", 70, y + 5.5);
  doc.text("Expiry Date", 108, y + 5.5);
  doc.text("Quantity", 140, y + 5.5);
  doc.text("Unit Price", 160, y + 5.5);
  doc.text("Line Total", 180, y + 5.5);

  // Line Items Table Rows
  doc.setFont("helvetica", "normal");
  y += 8;

  // Separate regular items from complimentary products
  const purchasedItems = items.filter(item => item.is_complimentary !== 1);
  const complimentaryItems = items.filter(item => item.is_complimentary === 1);

  // Line Items Table Rows (Purchased Products)
  doc.setFont("helvetica", "normal");
  y += 8;

  purchasedItems.forEach((item, index) => {
    // Find allocated batch details for this item
    const itemAlloc = allocations.filter(a => a.medicine_id === item.medicine_id);
    const batchNo = itemAlloc.map(a => a.batch_number).join(', ') || 'N/A';
    const expiry = itemAlloc.map(a => a.expiry_date ? a.expiry_date.split('T')[0] : '').filter(Boolean).join(', ') || 'N/A';

    // Zebra stripes
    if (index % 2 === 1) {
      doc.setFillColor(249, 250, 251); // slate-50/20
      doc.rect(14, y, 182, 8, "F");
    }

    doc.text(item.medicine_name || 'N/A', 16, y + 5.5);
    doc.text(batchNo, 70, y + 5.5);
    doc.text(expiry, 108, y + 5.5);
    doc.text(`${item.quantity} Packs`, 140, y + 5.5);
    doc.text(`₹${parseFloat(item.unit_price).toFixed(2)}`, 160, y + 5.5);
    doc.text(`₹${parseFloat(item.subtotal).toFixed(2)}`, 180, y + 5.5);
    y += 8;
  });

  // Render Complimentary Section if items exist
  if (complimentaryItems.length > 0) {
    y += 4;
    doc.setFillColor(240, 253, 244); // light green bg
    doc.rect(14, y, 182, 8, "F");
    
    doc.setFont("helvetica", "bold");
    doc.setTextColor(21, 128, 61); // emerald-700
    doc.text("Complimentary Products (Special Offers / Gifts)", 16, y + 5.5);
    doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
    doc.setFont("helvetica", "normal");
    y += 8;

    complimentaryItems.forEach((item, index) => {
      // Find allocated batch details for free item
      const itemAlloc = allocations.filter(a => a.medicine_id === item.medicine_id && a.order_item_id === item.order_item_id);
      const batchNo = itemAlloc.map(a => a.batch_number).join(', ') || 'N/A';
      const expiry = itemAlloc.map(a => a.expiry_date ? a.expiry_date.split('T')[0] : '').filter(Boolean).join(', ') || 'N/A';

      if (index % 2 === 1) {
        doc.setFillColor(240, 253, 244);
        doc.rect(14, y, 182, 8, "F");
      }

      doc.text(`${item.medicine_name} (${item.offer_reason || 'Loyal Customer'})`, 16, y + 5.5);
      doc.text(batchNo, 70, y + 5.5);
      doc.text(expiry, 108, y + 5.5);
      doc.text(`${item.quantity} Packs`, 140, y + 5.5);
      doc.text("₹0.00", 160, y + 5.5);
      doc.text("₹0.00 (Gift)", 180, y + 5.5);
      y += 8;
    });
  }

  // Divider Line
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.line(14, y + 2, 196, y + 2);
  y += 8;

  // Financial Summary Section
  doc.setFont("helvetica", "bold");
  doc.text("FINANCIAL SUMMARY", 110, y);
  doc.setFont("helvetica", "normal");

  doc.text(`Subtotal:`, 110, y + 6);
  doc.text(`₹${parseFloat(order.subtotal).toFixed(2)}`, 165, y + 6);

  if (parseFloat(order.discount_amount) > 0) {
    doc.text(`Discount (${order.discount_percentage}%):`, 110, y + 11);
    doc.text(`-₹${parseFloat(order.discount_amount).toFixed(2)}`, 165, y + 11);
    y += 5;
  }

  doc.text(`GST:`, 110, y + 11);
  doc.text(`₹${parseFloat(order.gst_amount).toFixed(2)}`, 165, y + 11);

  doc.text(`Delivery Charges:`, 110, y + 16);
  doc.text(`₹0.00 (Free)`, 165, y + 16);

  doc.setFont("helvetica", "bold");
  doc.text(`Grand Total:`, 110, y + 22);
  doc.text(`₹${parseFloat(order.total_amount).toFixed(2)}`, 165, y + 22);

  // Process / Operational Info
  y += 35;
  doc.line(14, y, 196, y);
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.text("ORDER INFORMATION", 14, y);
  doc.setFont("helvetica", "normal");
  doc.text(`Approved By: ${order.approved_by || 'System Auto-Allocated'}`, 14, y + 6);
  doc.text(`Approved Role: ${order.approved_role || 'Auto-System'}`, 14, y + 11);
  doc.text(`Order Status: ${order.status}`, 14, y + 16);

  // Footer
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.text("Thank you for choosing RR Medical Agency.", 105, 280, { align: "center" });

  doc.save(`Invoice_ORD${order.order_id}.pdf`);
};

export default downloadInvoicePDF;
