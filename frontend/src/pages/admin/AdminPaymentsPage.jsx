import React, { useEffect, useState, useContext } from 'react';
import { 
  CreditCard, Search, Eye, Download, FileText, 
  TrendingUp, Clock, AlertTriangle, CheckCircle2, 
  RefreshCw, DollarSign, Calendar, BarChart2, Plus, 
  ChevronRight, ArrowRight, Printer, Check 
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell
} from 'recharts';
import paymentService from '../../services/paymentService.js';
import customerService from '../../services/customerService.js';
import orderService from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate, formatOverdueDays } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { downloadInvoicePDF, downloadReceiptPDF } from '../../utils/paymentPDF.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useSearchParams } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext.jsx';

export const AdminPaymentsPage = () => {
  const { theme } = useTheme();
  const { user } = useContext(AuthContext);
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [isCustomerOrdersLoading, setIsCustomerOrdersLoading] = useState(false);
  const [reportsData, setReportsData] = useState(null);
  
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(tabParam || 'invoices'); // 'invoices', 'ledger', 'reports'
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // Ledger state
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [ledgerData, setLedgerData] = useState(null);
  const [isLedgerLoading, setIsLedgerLoading] = useState(false);

  // Modals
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceDetailsOpen, setInvoiceDetailsOpen] = useState(false);
  const [paymentsList, setPaymentsList] = useState([]);

  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [recordForm, setRecordForm] = useState({
    amount: '',
    paymentMethod: 'Bank Transfer',
    transactionReference: '',
    notes: ''
  });
  const [isRecording, setIsRecording] = useState(false);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusForm, setStatusForm] = useState({ status: 'Paid' });
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Verification Pending States
  const [pendingPayments, setPendingPayments] = useState([]);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [selectedVerification, setSelectedVerification] = useState(null);
  const [verificationAction, setVerificationAction] = useState('Approve');
  const [isVerifying, setIsVerifying] = useState(false);
  const [approvedAmount, setApprovedAmount] = useState('');

  // Manual Invoice CRUD States
  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false);
  const [editInvoiceOpen, setEditInvoiceOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerId: '',
    orderId: '',
    totalAmount: '',
    paidAmount: '0.00',
    dueDate: '',
    status: 'Pending'
  });
  const [editForm, setEditForm] = useState({
    invoiceId: '',
    totalAmount: '',
    paidAmount: '',
    dueDate: '',
    status: ''
  });
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);
  const [isEditingInvoice, setIsEditingInvoice] = useState(false);

  const handleSelectCustomerForInvoice = async (custId) => {
    setCreateForm(prev => ({ ...prev, customerId: custId, orderId: '' }));
    if (!custId) {
      setCustomerOrders([]);
      return;
    }
    setIsCustomerOrdersLoading(true);
    try {
      const ordersList = await orderService.getCustomerOrders(custId);
      setCustomerOrders(ordersList || []);
    } catch (e) {
      console.error("Failed to load customer orders", e);
      setCustomerOrders([]);
    } finally {
      setIsCustomerOrdersLoading(false);
    }
  };

  const handleCreateInvoiceSubmit = async (e) => {
    e.preventDefault();
    setIsCreatingInvoice(true);
    try {
      await paymentService.createInvoice({
        customerId: parseInt(createForm.customerId),
        orderId: createForm.orderId ? parseInt(createForm.orderId) : null,
        totalAmount: parseFloat(createForm.totalAmount),
        paidAmount: parseFloat(createForm.paidAmount),
        dueDate: createForm.dueDate,
        status: createForm.status
      });
      setCreateInvoiceOpen(false);
      fetchAdminPaymentsData();
      if (selectedCustomerId) {
        handleFetchLedger(selectedCustomerId);
      }
      alert("Manual invoice created successfully.");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create manual invoice.");
    } finally {
      setIsCreatingInvoice(false);
    }
  };

  const handleOpenEditInvoice = (invoice) => {
    setEditForm({
      invoiceId: invoice.invoice_id,
      totalAmount: parseFloat(invoice.total_amount).toFixed(2),
      paidAmount: parseFloat(invoice.paid_amount || 0).toFixed(2),
      dueDate: invoice.due_date ? new Date(invoice.due_date).toISOString().split('T')[0] : '',
      status: invoice.status
    });
    setInvoiceDetailsOpen(false);
    setEditInvoiceOpen(true);
  };

  const handleEditInvoiceSubmit = async (e) => {
    e.preventDefault();
    setIsEditingInvoice(true);
    try {
      await paymentService.editInvoice(editForm.invoiceId, {
        totalAmount: parseFloat(editForm.totalAmount),
        paidAmount: parseFloat(editForm.paidAmount),
        dueDate: editForm.dueDate,
        status: editForm.status
      });
      setEditInvoiceOpen(false);
      fetchAdminPaymentsData();
      if (selectedCustomerId) {
        handleFetchLedger(selectedCustomerId);
      }
      alert("Invoice updated successfully.");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update invoice.");
    } finally {
      setIsEditingInvoice(false);
    }
  };

  const fetchAdminPaymentsData = async () => {
    try {
      setIsLoading(true);
      const invoicesList = await paymentService.getAdminInvoices();
      setInvoices(invoicesList);

      const custs = await customerService.getAllCustomers();
      setCustomers(custs);

      const reports = await paymentService.getReports();
      setReportsData(reports);

      const pendingList = await paymentService.getPendingVerifications();
      setPendingPayments(pendingList);
    } catch (e) {
      console.error("Failed to fetch B2B admin payments statistics", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenVerification = (payment, action) => {
    setSelectedVerification(payment);
    setVerificationAction(action);
    setApprovedAmount(parseFloat(payment.amount).toFixed(2));
    setVerificationNotes(action === 'Approve' ? 'Payment received and verified successfully.' : 'Payment proof verification failed.');
    setVerificationModalOpen(true);
  };

  const handleProcessVerification = async (e) => {
    e.preventDefault();
    setIsVerifying(true);
    try {
      await paymentService.verifyPayment(
        selectedVerification.payment_id,
        verificationAction,
        verificationNotes,
        verificationAction === 'Approve' ? parseFloat(approvedAmount) : null
      );
      setVerificationModalOpen(false);
      fetchAdminPaymentsData();
      alert(`Payment verification successfully processed: ${verificationAction}d.`);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to process payment verification.");
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    fetchAdminPaymentsData();
  }, []);

  const handleFetchLedger = async (custId) => {
    if (!custId) return;
    try {
      setIsLedgerLoading(true);
      const ledger = await paymentService.getLedger(custId);
      setLedgerData(ledger);
    } catch (e) {
      console.error("Error loading ledger", e);
    } finally {
      setIsLedgerLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCustomerId) {
      handleFetchLedger(selectedCustomerId);
    }
  }, [selectedCustomerId]);

  const handleOpenDetails = async (invoice) => {
    try {
      const details = await paymentService.getInvoiceById(invoice.invoice_id);
      setSelectedInvoice(details.invoice);
      setPaymentsList(details.payments);
      setInvoiceDetailsOpen(true);
    } catch (e) {
      console.error("Failed to load invoice details", e);
    }
  };

  const handleOpenRecordPayment = (invoice) => {
    setSelectedInvoice(invoice);
    setRecordForm({
      amount: parseFloat(invoice.balance_amount).toFixed(2),
      paymentMethod: 'Bank Transfer',
      transactionReference: '',
      notes: ''
    });
    setRecordPaymentOpen(true);
  };

  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    setIsRecording(true);
    try {
      await paymentService.recordPayment({
        invoiceId: selectedInvoice.invoice_id,
        amount: parseFloat(recordForm.amount),
        paymentMethod: recordForm.paymentMethod,
        transactionReference: recordForm.transactionReference,
        notes: recordForm.notes
      });
      setRecordPaymentOpen(false);
      setInvoiceDetailsOpen(false);
      fetchAdminPaymentsData();
      if (selectedCustomerId) {
        handleFetchLedger(selectedCustomerId);
      }
      alert("Collection payment successfully recorded against invoice.");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to record payment.");
    } finally {
      setIsRecording(false);
    }
  };

  const handleOpenStatusModal = (invoice) => {
    setSelectedInvoice(invoice);
    setStatusForm({ status: invoice.status });
    setStatusModalOpen(true);
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    setIsUpdatingStatus(true);
    try {
      await paymentService.updateInvoiceStatus(selectedInvoice.invoice_id, statusForm.status);
      setStatusModalOpen(false);
      setInvoiceDetailsOpen(false);
      fetchAdminPaymentsData();
      alert("Invoice status manually adjusted.");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDownloadInvoice = (inv) => {
    // We already have customer details inside invoices query result
    const mockFullInvoice = {
      ...inv,
      phone: inv.phone || 'N/A',
      email: inv.email || 'N/A',
      gst_number: inv.gst_number || 'N/A',
      drug_license_number: inv.drug_license_number || 'N/A',
      address: inv.address || '',
      city: inv.city || '',
      state: inv.state || '',
      pin_code: inv.pin_code || ''
    };
    downloadInvoicePDF(mockFullInvoice);
  };

  const handleDownloadReceipt = (inv, payment) => {
    const mockFullInvoice = {
      ...inv,
      phone: inv.phone || 'N/A',
      email: inv.email || 'N/A',
      gst_number: inv.gst_number || 'N/A'
    };
    downloadReceiptPDF(mockFullInvoice, payment);
  };

  const handleExportCollections = () => {
    if (!invoices || invoices.length === 0) return;
    const headers = ['Invoice Number', 'Customer', 'Order Ref', 'Invoice Date', 'Due Date', 'Total Amount', 'Paid Amount', 'Balance', 'Status\n'];
    const csvRows = invoices.map(i => 
      `"${i.invoice_number}","${i.business_name}",#${i.order_id},"${new Date(i.invoice_date).toLocaleDateString()}","${new Date(i.due_date).toLocaleDateString()}",${i.total_amount},${i.paid_amount},${i.balance_amount},"${i.status}"`
    );
    const csvContent = headers.join(',') + csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "B2B_Invoices_Collection_Report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleTriggerReportExport = (reportType, format) => {
    let headers = [];
    let rows = [];
    let filename = `${reportType}_report`;

    if (reportType === 'daily_collection') {
      filename = 'Daily_Collection_Report';
      headers = ['Date', 'Amount Collected', 'Transaction Count'];
      rows = (reportsData?.dailyReport || []).map(r => [
        new Date(r.date).toLocaleDateString(),
        parseFloat(r.amount).toFixed(2),
        r.count
      ]);
    } else if (reportType === 'monthly_collection') {
      filename = 'Monthly_Collection_Report';
      headers = ['Month', 'Amount Collected', 'Transaction Count'];
      rows = (reportsData?.monthlyReport || []).map(r => [
        r.month,
        parseFloat(r.amount).toFixed(2),
        r.count
      ]);
    } else if (reportType === 'outstanding_customers') {
      filename = 'Outstanding_Customers_Report';
      headers = ['Business Name', 'Contact Person', 'Phone', 'Outstanding Balance', 'Last Payment Date'];
      rows = (reportsData?.outstandingCustomers || []).map(c => [
        c.business_name,
        c.contact_person,
        c.phone,
        parseFloat(c.outstanding_balance).toFixed(2),
        c.last_payment_date ? new Date(c.last_payment_date).toLocaleDateString() : 'Never'
      ]);
    } else if (reportType === 'overdue_payments') {
      filename = 'Overdue_Payments_Report';
      headers = ['Invoice Number', 'Business Name', 'Due Date', 'Total Invoice Amount', 'Outstanding Balance'];
      rows = invoices
        .filter(i => i.status === 'Overdue')
        .map(i => [
          i.invoice_number,
          i.business_name,
          new Date(i.due_date).toLocaleDateString(),
          parseFloat(i.total_amount).toFixed(2),
          parseFloat(i.balance_amount).toFixed(2)
        ]);
    } else if (reportType === 'customer_ledger') {
      if (!filterCustomer) {
        alert("Please select a B2B Customer to export their Ledger Report.");
        return;
      }
      const customer = customers.find(c => String(c.customer_id) === String(filterCustomer));
      filename = `Ledger_Report_${customer?.business_name?.replace(/\s+/g, '_')}`;
      headers = ['Date', 'Invoice/Details', 'Debit', 'Credit', 'Running Balance'];
      rows = (ledgerData?.ledger || []).map(e => [
        new Date(e.date).toLocaleDateString(),
        e.description,
        parseFloat(e.debit).toFixed(2),
        parseFloat(e.credit).toFixed(2),
        parseFloat(e.balance).toFixed(2)
      ]);
    } else if (reportType === 'payment_verification') {
      filename = 'Payment_Verification_Audit_Log';
      headers = ['Invoice Number', 'Claimed Amount', 'UTR Reference', 'Payment Method', 'Verification Status', 'Verified By Name', 'Date Submitted'];
      rows = pendingPayments.map(p => [
        p.invoice_number,
        parseFloat(p.amount).toFixed(2),
        p.transaction_reference,
        p.payment_method,
        p.status,
        p.verified_by_name || 'Awaiting audit',
        new Date(p.created_at).toLocaleDateString()
      ]);
    }

    if (format === 'PDF') {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>${filename.replace(/_/g, ' ')}</title>
            <style>
              body { font-family: sans-serif; padding: 20px; color: #334155; }
              h1 { font-size: 18px; border-bottom: 2px solid #2563eb; padding-bottom: 8px; margin-bottom: 15px; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th, td { border: 1px solid #e2e8f0; padding: 6px 10px; text-align: left; font-size: 10px; }
              th { background-color: #f8fafc; font-weight: bold; }
              .footer { margin-top: 30px; font-size: 8px; color: #94a3b8; text-align: center; }
            </style>
          </head>
          <body>
            <h1>${filename.replace(/_/g, ' ')}</h1>
            <p>Exported On: ${new Date().toLocaleString()}</p>
            <table>
              <thead>
                <tr>
                  ${headers.map(h => `<th>${h}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${rows.length === 0 ? '<tr><td colspan="10" style="text-align:center;">No data found</td></tr>' : rows.map(row => `<tr>${row.map(cell => `<td>${cell || '-'}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
            <div class="footer">RR Medical Agency B2B Accounting Department • Confidential Report</div>
            <script>window.print();</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    } else if (format === 'CSV' || format === 'Excel') {
      const fileExt = format === 'Excel' ? 'xls' : 'csv';
      const separator = format === 'Excel' ? '\t' : ',';
      const content = [headers.join(separator), ...rows.map(row => row.map(c => `"${c}"`).join(separator))].join('\n');
      const blob = new Blob([content], { type: format === 'Excel' ? 'application/vnd.ms-excel' : 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `${filename}.${fileExt}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const filteredInvoices = React.useMemo(() => {
    return invoices.filter(i => {
      if (filterCustomer && String(i.customer_id) !== String(filterCustomer)) return false;
      if (filterStatus) {
        if (filterStatus === 'Outstanding') {
          if (!['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(i.status)) return false;
        } else if (i.status !== filterStatus) {
          return false;
        }
      }
      if (filterStartDate && filterEndDate) {
        const date = new Date(i.invoice_date);
        const start = new Date(filterStartDate);
        const end = new Date(filterEndDate);
        if (date < start || date > end) return false;
      }
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return i.invoice_number.toLowerCase().includes(query) || 
               i.business_name.toLowerCase().includes(query) ||
               String(i.order_id).includes(query);
      }
      return true;
    });
  }, [invoices, filterCustomer, filterStatus, filterStartDate, filterEndDate, searchQuery]);

  // Aging pie chart data preparation
  const agingChartData = React.useMemo(() => {
    if (!reportsData || !reportsData.agingReport) return [];
    const aging = reportsData.agingReport;
    return [
      { name: 'Current Due', value: parseFloat(aging.current_due || 0), color: '#3B82F6' },
      { name: '1 - 30 Days', value: parseFloat(aging.aging_1_30 || 0), color: '#FBBF24' },
      { name: '31 - 60 Days', value: parseFloat(aging.aging_31_60 || 0), color: '#F97316' },
      { name: '61 - 90 Days', value: parseFloat(aging.aging_61_90 || 0), color: '#EF4444' },
      { name: '90+ Days Late', value: parseFloat(aging.aging_90_plus || 0), color: '#7F1D1D' }
    ].filter(item => item.value > 0);
  }, [reportsData]);

  const customerInvoices = React.useMemo(() => {
    if (!selectedCustomerId) return [];
    return invoices.filter(i => String(i.customer_id) === String(selectedCustomerId));
  }, [invoices, selectedCustomerId]);

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[400px] text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 rounded-xl p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-650"></div>
        <span className="ml-3 text-sm text-slate-500 font-semibold">Loading user profile...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slideup text-slate-800 dark:text-slate-100">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">B2B Payments & Collections Management</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Record customer collections, audit account ledger lines, track late payment aging, and export finance summaries.</p>
        </div>
        <div className="flex gap-2">
          {['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'].includes(user?.role) && (
            <button 
              onClick={() => setCreateInvoiceOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> Create Manual Invoice
            </button>
          )}
          <button 
            onClick={handleExportCollections}
            className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors shadow-sm"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV Report
          </button>
          <button 
            onClick={fetchAdminPaymentsData}
            className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors shadow-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Summary Stats Cards */}
      {reportsData && reportsData.summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total collections</span>
            <h3 className="text-lg font-bold text-emerald-600">{formatCurrency(reportsData.summary.totalCollections)}</h3>
            <p className="text-[10px] text-slate-400 font-medium">Accumulated portal collections</p>
          </div>

          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Outstanding amount</span>
            <h3 className="text-lg font-bold text-rose-600">{formatCurrency(reportsData.summary.outstandingAmount)}</h3>
            <p className="text-[10px] text-slate-400 font-medium">Outstanding customer balances</p>
          </div>

          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Partially Paid Invoices</span>
            <h3 className="text-lg font-bold text-indigo-600">{reportsData.summary.partiallyPaidCount} Invoices</h3>
            <p className="text-[10px] text-slate-400 font-medium">Partially settled accounts</p>
          </div>

          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Overdue Balance</span>
            <h3 className="text-lg font-bold text-red-650">{formatCurrency(reportsData.summary.overdueAmount)}</h3>
            <p className="text-[10px] text-red-650 font-bold">{reportsData.summary.overdueCount} Invoices Late</p>
          </div>

          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Today's collection</span>
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{formatCurrency(reportsData.summary.todayCollection)}</h3>
            <p className="text-[10px] text-slate-400 font-medium">Collected since midnight</p>
          </div>
        </div>
      )}

      <div className="flex border-b border-slate-200 dark:border-slate-700">
        {[
          { id: 'invoices', name: 'Invoices & Ledger Records' },
          { id: 'pending_verifications', name: 'Verification Pending Inboxes' },
          { id: 'ledger', name: 'Customer Ledgers Statement' },
          { id: 'reports', name: 'Aging & Collections Reporting' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center ${activeTab === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            <span>{tab.name}</span>
            {tab.id === 'pending_verifications' && pendingPayments.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] bg-rose-500 text-white font-bold animate-pulse">
                {pendingPayments.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* SUB TAB: INVOICES & LEDGERS RECORDS LIST */}
      {activeTab === 'invoices' && (
        <div className="space-y-6">
          {/* Advanced filters form */}
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
            {/* Customer select */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Customer Filter</label>
              <select
                value={filterCustomer}
                onChange={(e) => setFilterCustomer(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
              >
                <option value="">All Customers</option>
                {customers.map(c => (
                  <option key={c.customer_id} value={c.customer_id}>{c.business_name} ({c.customer_code || 'N/A'})</option>
                ))}
              </select>
            </div>

            {/* Status select */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Payment Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
              >
                <option value="">All Statuses</option>
                <option value="Outstanding">Outstanding</option>
                <option value="Paid">Paid</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Pending">Pending</option>
                <option value="Verification Pending">Verification Pending</option>
                <option value="Rejected">Rejected</option>
                <option value="Overdue">Overdue</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {/* Date Start */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">From Date</label>
              <input
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
              />
            </div>

            {/* Date End */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">To Date</label>
              <input
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
              />
            </div>

            {/* Search query */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Search Invoice/Order/Client</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400">
                  <Search className="h-3.5 w-3.5" />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. INV-000001..."
                  className="w-full pl-8 pr-2.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-xs bg-slate-50 focus:outline-none focus:ring-1 focus:ring-brand-blue font-semibold"
                />
              </div>
            </div>
          </div>

          {/* List Table */}
          {isLoading ? (
            <div className="flex py-20 items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-16 text-center text-slate-400">
              <FileText className="h-12 w-12 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold">No B2B invoices match current selection criteria.</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="px-6 py-4">Invoice Number</th>
                      <th className="px-6 py-4">Customer Name</th>
                      <th className="px-6 py-4">Invoice Date</th>
                      <th className="px-6 py-4">Due Date</th>
                      <th className="px-6 py-4 text-right">Total Amount</th>
                      <th className="px-6 py-4 text-right">Paid Amount</th>
                      <th className="px-6 py-4 text-right">Remaining Balance</th>
                      <th className="px-6 py-4">Payment Status</th>
                      <th className="px-6 py-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-750">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.invoice_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-850 dark:text-slate-100">{inv.invoice_number}</td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{inv.business_name}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Order Ref: #{inv.order_id}</div>
                        </td>
                        <td className="px-6 py-4 text-slate-500">{formatDate(inv.invoice_date).split(',')[0]}</td>
                        <td className="px-6 py-4 text-slate-500 font-medium">
                          <div>{formatDate(inv.due_date).split(',')[0]}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Term: {inv.credit_period || 30} Days</div>
                          <div className={`text-[10px] font-bold mt-0.5 ${inv.status === 'Paid' ? 'text-green-600 font-medium' : (inv.status === 'Overdue' ? 'text-red-500 font-bold' : 'text-blue-500 font-bold')}`}>
                            {formatOverdueDays(inv.due_date, inv.status)}
                          </div>
                          {inv.payment_extension_requested === 1 && inv.status !== 'Paid' && (
                            <span className="ml-1.5 inline-block bg-amber-50 text-amber-700 border border-amber-200 px-1 rounded text-[8px] font-bold">EXT REQ</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-slate-800 dark:text-slate-100">{formatCurrency(parseFloat(inv.total_amount))}</td>
                        <td className="px-6 py-4 text-right text-slate-500 font-semibold">{formatCurrency(parseFloat(inv.paid_amount || 0))}</td>
                        <td className="px-6 py-4 text-right font-bold text-rose-500">
                          {parseFloat(inv.balance_amount) > 0 ? formatCurrency(parseFloat(inv.balance_amount)) : '-'}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={inv.status} />
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenDetails(inv)}
                              className="p-1 hover:bg-slate-150 rounded text-slate-500 hover:text-slate-800 transition-colors"
                              title="Details Panel"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDownloadInvoice(inv)}
                              className="p-1 hover:bg-slate-150 rounded text-slate-500 hover:text-slate-800 transition-colors"
                              title="Invoice PDF"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            {['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(inv.status) && (
                              <button
                                onClick={() => handleOpenRecordPayment(inv)}
                                className="px-2 py-0.75 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold shadow-sm transition-colors"
                              >
                                Record
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB TAB: CUSTOMER LEDGER STATEMENT */}
      {activeTab === 'ledger' && (
        <div className="space-y-6">
          {/* Select Customer dropdown */}
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-xl shadow-sm space-y-4">
            <div className="max-w-md space-y-1.5">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Select B2B Account Customer</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
              >
                <option value="">-- Choose B2B Customer --</option>
                {customers.map(c => (
                  <option key={c.customer_id} value={c.customer_id}>{c.business_name} ({c.customer_code || 'N/A'})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Ledger display */}
          {selectedCustomerId ? (
            isLedgerLoading ? (
              <div className="flex py-20 items-center justify-center">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
              </div>
            ) : ledgerData ? (
              <div className="space-y-6">
                {/* Account statement statistics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-gradient-to-r from-slate-800 to-slate-900 rounded-xl p-5 text-white shadow-md">
                  <div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400">Credit Limit Cap</span>
                    <h3 className="text-xl font-bold">{formatCurrency(parseFloat(ledgerData.customer?.credit_limit || 200000))}</h3>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400">Outstanding Balance Due</span>
                    <h3 className="text-xl font-bold text-rose-450">{formatCurrency(parseFloat(ledgerData.customer?.outstanding_balance || 0))}</h3>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase tracking-wider text-slate-400">Available Account Credit</span>
                    <h3 className="text-xl font-bold text-emerald-450">
                      {formatCurrency(Math.max(0, parseFloat(ledgerData.customer?.credit_limit || 200000) - parseFloat(ledgerData.customer?.outstanding_balance || 0)))}
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left Col: Ledger Entries */}
                  <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm space-y-4 p-5">
                      <div className="flex justify-between items-center flex-wrap gap-4 border-b border-slate-100 pb-3">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Running Account Statement Rows</h3>
                        {ledgerData.ledger?.length > 0 && (
                          <button 
                            onClick={() => {
                              const headers = ['Date', 'Description', 'Debit', 'Credit', 'Balance\n'];
                              const csvRows = ledgerData.ledger.map(row => 
                                `"${new Date(row.date).toLocaleString()}","${row.description}",${row.debit},${row.credit},${row.balance}`
                              );
                              const csvContent = headers.join(',') + csvRows.join('\n');
                              const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                              const url = URL.createObjectURL(blob);
                              const link = document.createElement("a");
                              link.setAttribute("href", url);
                              link.setAttribute("download", `Ledger_Statement_${ledgerData.customer?.business_name?.replace(/\s+/g, '_')}.csv`);
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                            }}
                            className="flex items-center gap-1 text-[11px] text-brand-blue font-bold hover:underline"
                          >
                            <Download className="h-3 w-3" /> Export Ledger CSV
                          </button>
                        )}
                      </div>

                      {ledgerData.ledger?.length === 0 ? (
                        <p className="text-xs text-slate-400 italic text-center py-10">No statement history entries found for this customer.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-bold uppercase tracking-wider">
                                <th className="px-6 py-4">Transaction Date</th>
                                <th className="px-6 py-4">Details Description</th>
                                <th className="px-6 py-4 text-right">Debit (Amount Invoiced)</th>
                                <th className="px-6 py-4 text-right">Credit (Collected)</th>
                                <th className="px-6 py-4 text-right">Running Balance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-750">
                              {ledgerData.ledger.map((entry) => (
                                <tr key={entry.ledger_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                                  <td className="px-6 py-4 text-slate-500">{formatDate(entry.date)}</td>
                                  <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-350">{entry.description}</td>
                                  <td className="px-6 py-4 text-right font-medium text-rose-600">
                                    {parseFloat(entry.debit) > 0 ? `+${formatCurrency(parseFloat(entry.debit))}` : '-'}
                                  </td>
                                  <td className="px-6 py-4 text-right font-medium text-emerald-600">
                                    {parseFloat(entry.credit) > 0 ? `-${formatCurrency(parseFloat(entry.credit))}` : '-'}
                                  </td>
                                  <td className="px-6 py-4 text-right font-bold text-slate-800 dark:text-slate-100">
                                    {formatCurrency(parseFloat(entry.balance))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Col: Invoice & Payment Breakdown */}
                  <div className="space-y-6">
                    {/* Invoices breakdown card */}
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 shadow-sm space-y-4">
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 pb-2 border-b border-slate-100">B2B Invoice Breakdown</h3>
                      
                      {/* Overdue Invoices List */}
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-red-500 uppercase tracking-wider">Overdue Invoices ({customerInvoices.filter(i => i.status === 'Overdue').length})</span>
                        {customerInvoices.filter(i => i.status === 'Overdue').length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic">No overdue invoices.</p>
                        ) : (
                          <div className="space-y-1">
                            {customerInvoices.filter(i => i.status === 'Overdue').map(i => (
                              <div key={i.invoice_id} className="flex justify-between text-xs py-1 border-b border-dashed border-slate-150">
                                <span className="font-semibold text-slate-700 dark:text-slate-350">{i.invoice_number}</span>
                                <span className="font-bold text-red-650">{formatCurrency(parseFloat(i.balance_amount))}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Partially Paid Invoices List */}
                      <div className="space-y-2 mt-4">
                        <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">Partial Payments ({customerInvoices.filter(i => i.status === 'Partially Paid').length})</span>
                        {customerInvoices.filter(i => i.status === 'Partially Paid').length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic">No partially paid invoices.</p>
                        ) : (
                          <div className="space-y-1">
                            {customerInvoices.filter(i => i.status === 'Partially Paid').map(i => (
                              <div key={i.invoice_id} className="flex justify-between text-xs py-1 border-b border-dashed border-slate-150">
                                <span className="font-semibold text-slate-700 dark:text-slate-350">{i.invoice_number}</span>
                                <span className="font-bold text-indigo-600">{formatCurrency(parseFloat(i.balance_amount))} left</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Invoice History List */}
                      <div className="space-y-2 mt-4">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">All Customer Invoices ({customerInvoices.length})</span>
                        <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                          {customerInvoices.map(i => (
                            <div key={i.invoice_id} className="flex justify-between items-center text-xs py-1.5 border-b border-slate-100">
                              <div>
                                <span className="font-semibold text-slate-700 dark:text-slate-350">{i.invoice_number}</span>
                                <span className="text-[9px] text-slate-400 block">{new Date(i.invoice_date).toLocaleDateString()}</span>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-800 dark:text-slate-200 block">{formatCurrency(parseFloat(i.total_amount))}</span>
                                <span className="text-[9px] text-slate-450 block font-semibold">{i.status}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Payment History card */}
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 shadow-sm space-y-3">
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 pb-2 border-b border-slate-100">Recent Collections Payment History</h3>
                      <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                        {ledgerData.ledger?.filter(l => parseFloat(l.credit) > 0).length === 0 ? (
                          <p className="text-xs text-slate-400 italic text-center py-4">No recent payments recorded.</p>
                        ) : (
                          ledgerData.ledger?.filter(l => parseFloat(l.credit) > 0).map((l, index) => (
                            <div key={index} className="flex justify-between items-center text-xs py-1.5 border-b border-slate-100">
                              <div>
                                <span className="font-semibold text-slate-700 dark:text-slate-300 block">{l.description}</span>
                                <span className="text-[9px] text-slate-400 block">{new Date(l.date).toLocaleDateString()}</span>
                              </div>
                              <span className="font-bold text-emerald-600">-{formatCurrency(parseFloat(l.credit))}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null
          ) : (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-16 text-center text-slate-400">
              <Eye className="h-12 w-12 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold">Select a customer above to display their accounting statement ledger details.</p>
            </div>
          )}
        </div>
      )}

      {/* SUB TAB: REPORTS & ANALYTICS */}
      {activeTab === 'reports' && reportsData && (
        <div className="space-y-6">
          {/* ACCOUNTS MANAGER REPORTS EXPORT COMMAND CENTER */}
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-xl shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Accounts Manager Reports Export Command Center</h3>
              <p className="text-[10px] text-slate-400">Generate and export official PDF, Excel, or CSV formats for audit trails.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { id: 'daily_collection', name: 'Daily Collection Report', desc: 'Summary of payments collected day-by-day.' },
                { id: 'monthly_collection', name: 'Monthly Collection Report', desc: 'Consolidated monthly revenue collections logs.' },
                { id: 'outstanding_customers', name: 'Outstanding Customers List', desc: 'Active B2B customer outstanding balance details.' },
                { id: 'overdue_payments', name: 'Overdue Payments Aging list', desc: 'Invoices that have crossed 15-day credit limits.' },
                { id: 'customer_ledger', name: 'Customer Ledger Report', desc: 'Running transaction statement of B2B accounts.' },
                { id: 'payment_verification', name: 'Payment Verification Audit Log', desc: 'Verification status trails, audit remarks and staff logs.' }
              ].map(rep => (
                <div key={rep.id} className="border border-slate-200 dark:border-slate-750 p-4 rounded-xl space-y-3 bg-slate-50/50 dark:bg-slate-900/30">
                  <div>
                    <h4 className="text-xs font-bold text-slate-850 dark:text-slate-200">{rep.name}</h4>
                    <p className="text-[9px] text-slate-450 mt-0.5">{rep.desc}</p>
                  </div>
                  
                  {rep.id === 'customer_ledger' && (
                    <select
                      value={filterCustomer}
                      onChange={(e) => setFilterCustomer(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1 text-[10px] focus:ring-1 focus:ring-blue-500 focus:outline-none bg-white font-semibold"
                    >
                      <option value="">Select B2B Customer...</option>
                      {customers.map(c => (
                        <option key={c.customer_id} value={c.customer_id}>{c.business_name} ({c.customer_code || 'N/A'})</option>
                      ))}
                    </select>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleTriggerReportExport(rep.id, 'PDF')}
                      className="flex-1 py-1 text-[10px] bg-rose-600 hover:bg-rose-700 text-white rounded font-bold transition-colors"
                    >
                      PDF
                    </button>
                    <button
                      onClick={() => handleTriggerReportExport(rep.id, 'Excel')}
                      className="flex-1 py-1 text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold transition-colors"
                    >
                      Excel
                    </button>
                    <button
                      onClick={() => handleTriggerReportExport(rep.id, 'CSV')}
                      className="flex-1 py-1 text-[10px] bg-blue-600 hover:bg-blue-700 text-white rounded font-bold transition-colors"
                    >
                      CSV
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Analytics visualization row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Collections Trend Bar Chart */}
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Collections Inflow Trend (Daily)</h3>
              <div className="h-64 w-full text-xs">
                {reportsData.dailyReport?.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-slate-400">No collection trend data.</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[...reportsData.dailyReport].reverse()}>
                      <CartesianGrid stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} tickFormatter={(tick) => tick?.split('T')?.[0]} />
                      <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                      <Tooltip 
                        contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}}
                        itemStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}}
                        labelStyle={theme === 'dark' ? { color: '#CBD5E1' } : {}}
                      />
                      <Bar dataKey="amount" name="Collections Inflow" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Aging Report Pie Chart */}
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Outstanding Payment Aging Breakdown</h3>
              <div className="h-64 w-full flex flex-col sm:flex-row items-center justify-center gap-6">
                {agingChartData.length === 0 ? (
                  <div className="text-slate-400 text-xs">No aging balances recorded. All cleared!</div>
                ) : (
                  <>
                    <div className="h-full w-full sm:w-1/2 text-xs">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={agingChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={65}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {agingChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}}
                            itemStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Legend */}
                    <div className="space-y-2 text-xs w-full sm:w-1/2">
                      {agingChartData.map(item => (
                        <div key={item.name} className="flex justify-between items-center">
                          <span className="flex items-center gap-2 text-slate-500 font-semibold">
                            <span className="h-3 w-3 rounded-full inline-block" style={{ backgroundColor: item.color }}></span>
                            {item.name}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">{formatCurrency(item.value)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Outstanding & Overdue tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Outstanding Clients */}
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b pb-2">Top Outstanding Customers</h3>
              {reportsData.outstandingCustomers?.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No customers with outstanding balances.</p>
              ) : (
                <div className="overflow-x-auto max-h-60">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b text-slate-500 font-bold uppercase">
                        <th className="px-4 py-2">Customer</th>
                        <th className="px-4 py-2 text-right">Outstanding</th>
                        <th className="px-4 py-2">Last Payment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportsData.outstandingCustomers.slice(0, 10).map((c) => (
                        <tr key={c.customer_id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 font-semibold text-slate-800">{c.business_name}</td>
                          <td className="px-4 py-2 text-right font-bold text-rose-500">{formatCurrency(parseFloat(c.outstanding_balance))}</td>
                          <td className="px-4 py-2 text-slate-400 text-[10px]">{c.last_payment_date ? formatDate(c.last_payment_date).split(',')[0] : 'Never'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Overdue Clients */}
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-xl shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b pb-2">Critical Overdue Customers</h3>
              {reportsData.overdueCustomers?.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No customers with overdue balances. Clear records!</p>
              ) : (
                <div className="overflow-x-auto max-h-60">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b text-slate-500 font-bold uppercase">
                        <th className="px-4 py-2">Customer</th>
                        <th className="px-4 py-2 text-center">Overdue Invoices</th>
                        <th className="px-4 py-2 text-right">Overdue Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportsData.overdueCustomers.slice(0, 10).map((c) => (
                        <tr key={c.customer_id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 font-semibold text-slate-800">{c.business_name}</td>
                          <td className="px-4 py-2 text-center text-red-500 font-bold">{c.overdue_invoices_count}</td>
                          <td className="px-4 py-2 text-right font-bold text-red-650">{formatCurrency(parseFloat(c.overdue_balance))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB: PENDING VERIFICATIONS */}
      {activeTab === 'pending_verifications' && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Pending Payment Receipts Verification Inbox</h3>
              <p className="text-[10px] text-slate-400">Review, approve, or reject customer-submitted payment claims and UTR transactions.</p>
            </div>
            <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-lg uppercase tracking-wider">
              {pendingPayments.length} Pending Claim(s)
            </span>
          </div>

          {pendingPayments.length === 0 ? (
            <div className="text-center py-12 text-slate-400 space-y-2">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
              <p className="text-xs font-semibold">Verification queue is completely clear!</p>
              <p className="text-[10px]">All customer payment receipt logs have been verified.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-450 font-bold uppercase text-[10px]">
                    <th className="p-3">Client details</th>
                    <th className="p-3">Invoice Number</th>
                    <th className="p-3">Claimed Amount</th>
                    <th className="p-3">Reference (UTR)</th>
                    <th className="p-3">Payment Method</th>
                    <th className="p-3">Date Claimed</th>
                    <th className="p-3">Payment Proof</th>
                    <th className="p-3 text-right">Verification Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-750">
                  {pendingPayments.map(p => (
                    <tr key={p.payment_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="p-3">
                        <span className="font-bold text-slate-800 dark:text-slate-100 block">{p.business_name}</span>
                        <span className="text-[10px] text-slate-400">{p.contact_person}</span>
                      </td>
                      <td className="p-3 font-semibold text-brand-blue">{p.invoice_number}</td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-100">{formatCurrency(parseFloat(p.amount))}</td>
                      <td className="p-3 font-mono font-bold text-slate-500 dark:text-slate-450">{p.transaction_reference}</td>
                      <td className="p-3 font-semibold">{p.payment_method}</td>
                      <td className="p-3 text-slate-400">{formatDate(p.created_at)}</td>
                      <td className="p-3">
                        {p.attachment_path ? (
                          <a
                            href={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${p.attachment_path}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-bold rounded-lg transition-colors inline-flex border border-blue-200"
                          >
                            <Eye className="h-3 w-3" /> View Proof
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">No proof uploaded</span>
                        )}
                      </td>
                      <td className="p-3 text-right space-x-2 shrink-0">
                        <button
                          onClick={() => handleOpenVerification(p, 'Approve')}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-sm transition-colors"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleOpenVerification(p, 'Reject')}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-sm transition-colors"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DETAILS DRAWER MODAL */}
      {selectedInvoice && (
        <Modal 
          isOpen={invoiceDetailsOpen} 
          onClose={() => setInvoiceDetailsOpen(false)}
          title={`Invoice Audit panel: ${selectedInvoice.invoice_number}`}
        >
          <div className="space-y-6 text-slate-800 dark:text-slate-200">
            {/* Meta */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-xs">
              <div>
                <p className="text-slate-400 font-medium">B2B Customer</p>
                <p className="font-bold text-slate-800 dark:text-slate-100">{selectedInvoice.business_name}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Invoice Number</p>
                <p className="font-bold text-slate-800 dark:text-slate-100">{selectedInvoice.invoice_number}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Invoice Date</p>
                <p className="font-semibold">{formatDate(selectedInvoice.invoice_date)}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Due Date</p>
                <p className={`font-bold ${selectedInvoice.status === 'Overdue' ? 'text-red-500' : ''}`}>
                  {formatDate(selectedInvoice.due_date)}
                </p>
              </div>
              <div className="col-span-2 border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between items-center mt-1">
                <div>
                  <p className="text-slate-400 font-medium">Collection Status</p>
                  <StatusBadge status={selectedInvoice.status} />
                </div>
                <div className="text-right">
                  <p className="text-slate-400 font-medium">Outstanding Balance</p>
                  <p className="text-sm font-bold text-rose-500">{formatCurrency(parseFloat(selectedInvoice.balance_amount))}</p>
                </div>
              </div>
            </div>

            {/* Invoices breakdown info */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Account Statement values</h4>
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden text-xs">
                <div className="grid grid-cols-3 bg-slate-50 dark:bg-slate-900 px-4 py-2 border-b border-slate-200 dark:border-slate-700 text-slate-400 font-semibold">
                  <div>Type</div>
                  <div className="text-right">Amount</div>
                  <div className="text-right">Settled Amount</div>
                </div>
                <div className="grid grid-cols-3 px-4 py-3 border-b border-slate-100 dark:border-slate-750">
                  <div className="font-medium text-slate-700 dark:text-slate-300">Total Invoice Amount</div>
                  <div className="text-right font-semibold">{formatCurrency(parseFloat(selectedInvoice.total_amount))}</div>
                  <div className="text-right text-slate-400">-</div>
                </div>
                <div className="grid grid-cols-3 px-4 py-3 border-b border-slate-100 dark:border-slate-750">
                  <div className="font-medium text-slate-700 dark:text-slate-300 text-emerald-600">Total Collections Recorded</div>
                  <div className="text-right text-slate-400">-</div>
                  <div className="text-right font-bold text-emerald-600">-{formatCurrency(parseFloat(selectedInvoice.paid_amount || 0))}</div>
                </div>
                <div className="grid grid-cols-3 px-4 py-3 bg-slate-50 dark:bg-slate-900 font-bold">
                  <div>Remaining Net Balance</div>
                  <div className="text-right text-slate-400">-</div>
                  <div className="text-right text-rose-500">{formatCurrency(parseFloat(selectedInvoice.balance_amount))}</div>
                </div>
              </div>
            </div>

            {/* Payments List */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Recorded Collections History</h4>
              {paymentsList.length === 0 ? (
                <p className="text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-lg">
                  No payment collections recorded against this invoice yet.
                </p>
              ) : (
                <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                  {paymentsList.map((payment) => (
                    <div key={payment.payment_id} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-lg flex justify-between items-start text-xs">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">Received via {payment.payment_method}</p>
                        <p className="text-slate-400 mt-0.5">Reference ID: {payment.transaction_reference || 'N/A'}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(payment.payment_date)}</p>
                      </div>
                      <div className="text-right space-y-1.5">
                        <span className="font-bold text-emerald-600">{formatCurrency(parseFloat(payment.amount))}</span>
                        <button
                          onClick={() => handleDownloadReceipt(selectedInvoice, payment)}
                          className="flex items-center gap-1 text-[10px] text-brand-blue font-bold hover:underline"
                        >
                          <Download className="h-3 w-3" /> Receipt PDF
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              {['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(selectedInvoice.status) && (
                <button
                  onClick={() => handleOpenRecordPayment(selectedInvoice)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors"
                >
                  Record Collection Payment
                </button>
              )}
              {['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'].includes(user?.role) && (
                <button
                  onClick={() => handleOpenEditInvoice(selectedInvoice)}
                  className="px-4 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors"
                >
                  Edit Invoice
                </button>
              )}
              <button
                onClick={() => handleOpenStatusModal(selectedInvoice)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-655 transition-colors shadow-sm"
              >
                Change Invoice Status
              </button>
              <button
                onClick={() => setInvoiceDetailsOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* RECORD PAYMENT MODAL */}
      {selectedInvoice && (
        <Modal 
          isOpen={recordPaymentOpen} 
          onClose={() => setRecordPaymentOpen(false)}
          title={`Record B2B Collection Payment: ${selectedInvoice.invoice_number}`}
        >
          <form onSubmit={handleRecordPaymentSubmit} className="space-y-5 text-slate-800 dark:text-slate-200">
            <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-xs space-y-1.5">
              <p className="text-slate-400 font-medium">B2B Customer: <strong className="text-slate-700 dark:text-slate-300">{selectedInvoice.business_name}</strong></p>
              <p className="text-slate-400 font-medium">Invoice Number: <strong className="text-slate-700 dark:text-slate-300">{selectedInvoice.invoice_number}</strong></p>
              <p className="text-slate-400 font-medium">Remaining Invoice Balance: <strong className="text-rose-500">{formatCurrency(parseFloat(selectedInvoice.balance_amount))}</strong></p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Collected Amount (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={recordForm.amount}
                  onChange={(e) => setRecordForm({ ...recordForm, amount: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                  placeholder="e.g. 15000.00"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Payment Method</label>
                <select
                  value={recordForm.paymentMethod}
                  onChange={(e) => setRecordForm({ ...recordForm, paymentMethod: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                >
                  <option value="Bank Transfer">NEFT/RTGS Bank Transfer</option>
                  <option value="UPI">UPI Payment</option>
                  <option value="Cheque">Bank Demand Draft / Cheque</option>
                  <option value="Cash">Cash Collected</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Transaction Reference Number</label>
                <input
                  type="text"
                  value={recordForm.transactionReference}
                  onChange={(e) => setRecordForm({ ...recordForm, transactionReference: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-mono"
                  placeholder="e.g. TXN-10471904791"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Internal Notes</label>
                <textarea
                  rows="3"
                  value={recordForm.notes}
                  onChange={(e) => setRecordForm({ ...recordForm, notes: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50"
                  placeholder="Enter invoice status adjustments or check clearance notes..."
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              <button
                type="submit"
                disabled={isRecording}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors disabled:opacity-50"
              >
                {isRecording ? "Saving Payment Collection..." : "Record Payment Collection"}
              </button>
              <button
                type="button"
                onClick={() => setRecordPaymentOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* CHANGE STATUS MODAL */}
      {selectedInvoice && (
        <Modal 
          isOpen={statusModalOpen} 
          onClose={() => setStatusModalOpen(false)}
          title={`Adjust Invoice status: ${selectedInvoice.invoice_number}`}
        >
          <form onSubmit={handleStatusSubmit} className="space-y-5 text-slate-800 dark:text-slate-200">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Select Invoice status</label>
                <select
                  value={statusForm.status}
                  onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                >
                  <option value="Paid">Paid (Invoice fully settled)</option>
                  <option value="Partially Paid">Partially Paid (Partial settlement)</option>
                  <option value="Pending">Pending (Awaiting payment)</option>
                  <option value="Verification Pending">Verification Pending</option>
                  <option value="Rejected">Rejected (Verification failed)</option>
                  <option value="Overdue">Overdue (Due date passed)</option>
                  <option value="Cancelled">Cancelled (Order voided / Offset ledger)</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-2">
                  WARNING: Marking an invoice as Cancelled will automatically issue a credit offset in the customer ledger balance to net out the invoice debit.
                </p>
              </div>
            </div>

            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              <button
                type="submit"
                disabled={isUpdatingStatus}
                className="px-5 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors disabled:opacity-50"
              >
                {isUpdatingStatus ? "Applying Status Change..." : "Apply Status Change"}
              </button>
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* VERIFICATION DECISION MODAL */}
      {selectedVerification && (
        <Modal
          isOpen={verificationModalOpen}
          onClose={() => setVerificationModalOpen(false)}
          title={`${verificationAction === 'Approve' ? 'Approve Payment Claim' : 'Reject Payment Claim'}: ${selectedVerification.invoice_number}`}
        >
          <form onSubmit={handleProcessVerification} className="space-y-4 text-slate-800 dark:text-slate-200">
            <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-xs space-y-2.5">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-slate-250 pb-2.5">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide">Client Details</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedVerification.contact_person}</span>
                  <span className="block font-bold text-slate-900 dark:text-slate-100 text-[11px]">{selectedVerification.business_name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide">Order & Invoice ID</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 block">Order Ref: #{selectedVerification.order_id}</span>
                  <span className="font-bold text-brand-blue block">Inv No: {selectedVerification.invoice_number}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-250 pb-2.5">
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Invoice Date</span>
                  <span className="font-semibold block">{formatDate(selectedVerification.invoice_date)}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Total Invoice Value</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 block">{formatCurrency(parseFloat(selectedVerification.total_amount))}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Remaining Due Balance</span>
                  <span className="font-bold text-rose-600 block">{formatCurrency(parseFloat(selectedVerification.balance_amount))}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 py-1">
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Amount Submitted</span>
                  <span className="font-bold text-brand-blue text-sm block">{formatCurrency(parseFloat(selectedVerification.amount))}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Payment Method</span>
                  <span className="font-semibold block">{selectedVerification.payment_method}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Submission Time</span>
                  <span className="font-semibold block">{formatDate(selectedVerification.created_at)}</span>
                </div>
              </div>

              <div className="border-t border-slate-250 pt-2">
                <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide">Transaction reference (UTR)</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 text-xs block select-all">{selectedVerification.transaction_reference}</span>
              </div>

              {selectedVerification.attachment_path && (
                <div className="border-t border-slate-250 pt-3">
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wide mb-1.5">Uploaded Proof Screenshot / Receipt</span>
                  <div className="bg-slate-100 dark:bg-slate-950 p-2 rounded-lg border border-slate-250 flex items-center justify-center">
                    <img 
                      src={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${selectedVerification.attachment_path}`} 
                      alt="Payment Claim Screenshot"
                      className="max-h-60 rounded object-contain cursor-zoom-in"
                      onClick={() => window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${selectedVerification.attachment_path}`, '_blank')}
                    />
                  </div>
                  <p className="text-[9px] text-slate-400 mt-1 text-center">Click image above to preview full size in new tab</p>
                </div>
              )}
            </div>

            {verificationAction === 'Approve' && (
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Approved / Verified Amount (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  max={parseFloat(selectedVerification.balance_amount)}
                  value={approvedAmount}
                  onChange={(e) => setApprovedAmount(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Adjust this value to record a **Partial Payment** verification decision if it differs from the claimed amount.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">
                {verificationAction === 'Approve' ? 'Approval Notes' : 'Rejection Reason (Will be sent to client)'}
              </label>
              <textarea
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                required
                rows={3}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50"
                placeholder={verificationAction === 'Approve' ? 'e.g. Verified transaction reference at Bank Account ledger.' : 'e.g. UTR reference number not found in bank ledger statement.'}
              />
            </div>

            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              <button
                type="submit"
                disabled={isVerifying}
                className={`px-5 py-2 text-white rounded-xl text-xs font-bold shadow-md transition-colors ${verificationAction === 'Approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
              >
                {isVerifying ? "Processing..." : `Confirm ${verificationAction}`}
              </button>
              <button
                type="button"
                onClick={() => setVerificationModalOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
      {/* CREATE MANUAL INVOICE MODAL */}
      {createInvoiceOpen && (
        <Modal
          isOpen={createInvoiceOpen}
          onClose={() => setCreateInvoiceOpen(false)}
          title="Create Manual Invoice Statement"
        >
          <form onSubmit={handleCreateInvoiceSubmit} className="space-y-4 text-slate-800 dark:text-slate-200">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Select B2B Customer</label>
                <select
                  required
                  value={createForm.customerId}
                  onChange={(e) => handleSelectCustomerForInvoice(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                >
                  <option value="">Choose B2B Customer...</option>
                  {customers.map(c => (
                    <option key={c.customer_id} value={c.customer_id}>{c.business_name} ({c.customer_code || 'N/A'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Select B2B Order (Optional)</label>
                <select
                  value={createForm.orderId || ''}
                  onChange={(e) => {
                    const ordId = e.target.value;
                    const selectedOrd = customerOrders.find(o => String(o.order_id) === String(ordId));
                    setCreateForm(prev => ({
                      ...prev,
                      orderId: ordId,
                      totalAmount: selectedOrd ? selectedOrd.total_amount : prev.totalAmount
                    }));
                  }}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold font-mono"
                  disabled={!createForm.customerId || isCustomerOrdersLoading}
                >
                  <option value="">-- Choose Order (No link) --</option>
                  {customerOrders.map(o => (
                    <option key={o.order_id} value={o.order_id}>
                      Order #{o.order_id} - {new Date(o.order_date).toLocaleDateString()} - {formatCurrency(parseFloat(o.total_amount))} ({o.status})
                    </option>
                  ))}
                </select>
                {isCustomerOrdersLoading && (
                  <p className="text-[10px] text-blue-550 animate-pulse mt-1">Loading customer orders...</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Total Invoice Amount (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={createForm.totalAmount}
                    onChange={(e) => setCreateForm({ ...createForm, totalAmount: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Prepaid / Settled Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={createForm.paidAmount}
                    onChange={(e) => setCreateForm({ ...createForm, paidAmount: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Payment Due Date</label>
                  <input
                    type="date"
                    required
                    value={createForm.dueDate}
                    onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Initial Invoice Status</label>
                  <select
                    value={createForm.status}
                    onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                  >
                    <option value="Pending">Pending (Unpaid)</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Paid">Paid (Fully Settled)</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Order ID Reference (Optional)</label>
                <input
                  type="number"
                  value={createForm.orderId}
                  onChange={(e) => setCreateForm({ ...createForm, orderId: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50"
                  placeholder="e.g. 1024"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              <button
                type="submit"
                disabled={isCreatingInvoice}
                className="px-5 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors"
              >
                {isCreatingInvoice ? "Creating Invoice..." : "Create Invoice"}
              </button>
              <button
                type="button"
                onClick={() => setCreateInvoiceOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* EDIT MANUAL INVOICE MODAL */}
      {editInvoiceOpen && (
        <Modal
          isOpen={editInvoiceOpen}
          onClose={() => setEditInvoiceOpen(false)}
          title="Edit Invoice Details"
        >
          <form onSubmit={handleEditInvoiceSubmit} className="space-y-4 text-slate-800 dark:text-slate-200">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Total Invoice Amount (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editForm.totalAmount}
                    onChange={(e) => setEditForm({ ...editForm, totalAmount: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Settled Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editForm.paidAmount}
                    onChange={(e) => setEditForm({ ...editForm, paidAmount: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Payment Due Date</label>
                  <input
                    type="date"
                    required
                    value={editForm.dueDate}
                    onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1 uppercase tracking-wider">Invoice Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                  >
                    <option value="Pending">Pending (Unpaid)</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Paid">Paid (Fully Settled)</option>
                    <option value="Overdue">Overdue</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              <button
                type="submit"
                disabled={isEditingInvoice}
                className="px-5 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors"
              >
                {isEditingInvoice ? "Saving Changes..." : "Save Invoice"}
              </button>
              <button
                type="button"
                onClick={() => setEditInvoiceOpen(false)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default AdminPaymentsPage;
