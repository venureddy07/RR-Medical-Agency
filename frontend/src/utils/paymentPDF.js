import { jsPDF } from 'jspdf';

export const downloadInvoicePDF = (invoice) => {
  const doc = new jsPDF();
  const navyColor = [15, 23, 42]; 
  const grayColor = [100, 116, 139]; 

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
  doc.setDrawColor(226, 232, 240); 
  doc.setLineWidth(0.5);
  doc.line(14, 28, 196, 28);

  // Customer Details Column (Left)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.text("BILL TO (CUSTOMER)", 14, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Business Name: ${invoice.business_name || 'N/A'}`, 14, 42);
  doc.text(`Contact Person: ${invoice.contact_person || 'N/A'}`, 14, 47);
  doc.text(`Customer ID: #C-${invoice.customer_id || 'N/A'}`, 14, 52);
  doc.text(`GST Number: ${invoice.gst_number || 'N/A'}`, 14, 57);
  doc.text(`Drug License: ${invoice.drug_license_number || 'N/A'}`, 14, 62);
  doc.text(`Phone: ${invoice.phone || 'N/A'}`, 14, 67);
  doc.text(`Email: ${invoice.email || 'N/A'}`, 14, 72);
  
  const fullAddress = `${invoice.address || ''}, ${invoice.city || ''}, ${invoice.state || ''} - ${invoice.pin_code || ''}`;
  const splitAddress = doc.splitTextToSize(`Address: ${fullAddress}`, 80);
  doc.text(splitAddress, 14, 77);

  // Invoice Details Column (Right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("INVOICE DETAILS", 110, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Invoice Number: ${invoice.invoice_number}`, 110, 42);
  doc.text(`Order Reference: #${invoice.order_id}`, 110, 47);
  doc.text(`Invoice Date: ${new Date(invoice.invoice_date).toLocaleDateString()}`, 110, 52);
  doc.text(`Due Date: ${new Date(invoice.due_date).toLocaleDateString()}`, 110, 57);
  doc.text(`Credit Limit: INR ${parseFloat(invoice.credit_limit || 200000).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 110, 62);
  doc.text(`Payment Status: ${invoice.status}`, 110, 67);

  // Financial details Table Header
  let y = 100;
  doc.setFillColor(248, 250, 252); 
  doc.rect(14, y, 182, 8, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.text("Description", 16, y + 5.5);
  doc.text("Total Amount", 100, y + 5.5);
  doc.text("Paid Amount", 140, y + 5.5);
  doc.text("Balance Due", 170, y + 5.5);

  // Rows
  doc.setFont("helvetica", "normal");
  y += 8;
  doc.text(`Wholesale pharmaceutical supply for Order #${invoice.order_id}`, 16, y + 5.5);
  doc.text(`INR ${parseFloat(invoice.total_amount).toFixed(2)}`, 100, y + 5.5);
  doc.text(`INR ${parseFloat(invoice.paid_amount || 0).toFixed(2)}`, 140, y + 5.5);
  doc.text(`INR ${parseFloat(invoice.balance_amount).toFixed(2)}`, 170, y + 5.5);
  
  y += 8;
  doc.line(14, y + 2, 196, y + 2);
  y += 12;

  // Totals Summary
  doc.setFont("helvetica", "bold");
  doc.text("FINANCIAL SUMMARY", 110, y);
  doc.setFont("helvetica", "normal");

  doc.text(`Total Invoice Amount:`, 110, y + 6);
  doc.text(`INR ${parseFloat(invoice.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 6);

  doc.text(`Total Paid To Date:`, 110, y + 11);
  doc.text(`INR ${parseFloat(invoice.paid_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 11);

  doc.setFont("helvetica", "bold");
  doc.text(`Net Balance Due:`, 110, y + 17);
  doc.text(`INR ${parseFloat(invoice.balance_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 17);

  // Footer
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.text("This is a computer generated B2B tax invoice.", 105, 280, { align: "center" });

  doc.save(`Invoice_${invoice.invoice_number}.pdf`);
};

export const downloadReceiptPDF = (invoice, payment) => {
  const doc = new jsPDF();
  const navyColor = [15, 23, 42]; 
  const grayColor = [100, 116, 139]; 

  // Title / Header
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("RR MEDICAL AGENCY", 14, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.text("Payment Receipt & Collection Voucher", 14, 25);

  // Divider Line
  doc.setDrawColor(226, 232, 240); 
  doc.setLineWidth(0.5);
  doc.line(14, 28, 196, 28);

  // Customer Details Column (Left)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.text("RECEIVED FROM", 14, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Business Name: ${invoice.business_name || 'N/A'}`, 14, 42);
  doc.text(`Customer ID: #C-${invoice.customer_id || 'N/A'}`, 14, 47);
  doc.text(`Phone: ${invoice.phone || 'N/A'}`, 14, 52);
  doc.text(`GST Number: ${invoice.gst_number || 'N/A'}`, 14, 57);

  // Receipt details Column (Right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("RECEIPT DETAILS", 110, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Receipt ID: REC-${String(payment.payment_id).padStart(6, '0')}`, 110, 42);
  doc.text(`Payment Date: ${new Date(payment.payment_date).toLocaleString()}`, 110, 47);
  doc.text(`Invoice Reference: ${invoice.invoice_number}`, 110, 52);
  doc.text(`Payment Method: ${payment.payment_method}`, 110, 57);
  doc.text(`Transaction Reference: ${payment.transaction_reference || 'N/A'}`, 110, 62);

  // Table
  let y = 80;
  doc.setFillColor(248, 250, 252); 
  doc.rect(14, y, 182, 8, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(navyColor[0], navyColor[1], navyColor[2]);
  doc.text("Description", 16, y + 5.5);
  doc.text("Amount Received", 150, y + 5.5);

  // Rows
  doc.setFont("helvetica", "normal");
  y += 8;
  doc.text(`Wholesale invoice credit receipt for Invoice ${invoice.invoice_number} (Order #${invoice.order_id})`, 16, y + 5.5);
  doc.text(`INR ${parseFloat(payment.amount).toFixed(2)}`, 150, y + 5.5);
  
  y += 8;
  doc.line(14, y + 2, 196, y + 2);
  y += 12;

  // Totals Summary
  doc.setFont("helvetica", "bold");
  doc.text("ACCOUNT STATEMENT SUMMARY", 100, y);
  doc.setFont("helvetica", "normal");

  doc.text(`Invoice Total Amount:`, 100, y + 6);
  doc.text(`INR ${parseFloat(invoice.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 6);

  doc.text(`Amount Paid in this Receipt:`, 100, y + 11);
  doc.text(`INR ${parseFloat(payment.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 11);

  doc.text(`Total Paid Cumulative:`, 100, y + 16);
  doc.text(`INR ${parseFloat(invoice.paid_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 16);

  doc.setFont("helvetica", "bold");
  doc.text(`Remaining Invoice Balance:`, 100, y + 22);
  doc.text(`INR ${parseFloat(invoice.balance_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 160, y + 22);

  // Footer
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.5);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.text("Thank you for your prompt business payment clearance.", 105, 280, { align: "center" });

  doc.save(`Receipt_REC${payment.payment_id}.pdf`);
};
