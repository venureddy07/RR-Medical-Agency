import React, { useEffect, useState } from 'react';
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
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { downloadInvoicePDF, downloadReceiptPDF } from '../../utils/paymentPDF.js';
import { useTheme } from '../../context/ThemeContext.jsx';

export const AdminPaymentsPage = () => {
  const { theme } = useTheme();
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [reportsData, setReportsData] = useState(null);
  
  const [activeTab, setActiveTab] = useState('invoices'); // 'invoices', 'ledger', 'reports'
  const [isLoading, setIsLoading] = useState(true);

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

  const fetchAdminPaymentsData = async () => {
    try {
      setIsLoading(true);
      const invoicesList = await paymentService.getInvoices();
      setInvoices(invoicesList);

      const custs = await customerService.getAllCustomers();
      setCustomers(custs);

      const reports = await paymentService.getReports();
      setReportsData(reports);
    } catch (e) {
      console.error("Failed to fetch B2B admin payments statistics", e);
    } finally {
      setIsLoading(false);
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

  const filteredInvoices = React.useMemo(() => {
    return invoices.filter(i => {
      if (filterCustomer && String(i.customer_id) !== String(filterCustomer)) return false;
      if (filterStatus) {
        if (filterStatus === 'Outstanding') {
          if (!['Unpaid', 'Partially Paid', 'Overdue'].includes(i.status)) return false;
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

  return (
    <div className="space-y-6 animate-slideup text-slate-800 dark:text-slate-100">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">B2B Payments & Collections Management</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Record customer collections, audit account ledger lines, track late payment aging, and export finance summaries.</p>
        </div>
        <div className="flex gap-2">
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
            <p className="text-[10px] text-slate-400 font-medium">Unpaid customer balances</p>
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

      {/* Main Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-700">
        {[
          { id: 'invoices', name: 'Invoices & Ledger Records' },
          { id: 'ledger', name: 'Customer Ledgers Statement' },
          { id: 'reports', name: 'Aging & Collections Reporting' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${activeTab === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            {tab.name}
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
                  <option key={c.customer_id} value={c.customer_id}>{c.business_name}</option>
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
                <option value="Unpaid">Unpaid</option>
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
                          {formatDate(inv.due_date).split(',')[0]}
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
                            {['Unpaid', 'Partially Paid', 'Overdue'].includes(inv.status) && (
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
                  <option key={c.customer_id} value={c.customer_id}>{c.business_name} ({c.contact_person})</option>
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

                {/* Ledger entries list */}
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
                              <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-300">{entry.description}</td>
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
              {['Unpaid', 'Partially Paid', 'Overdue'].includes(selectedInvoice.status) && (
                <button
                  onClick={() => handleOpenRecordPayment(selectedInvoice)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors"
                >
                  Record Collection Payment
                </button>
              )}
              <button
                onClick={() => handleOpenStatusModal(selectedInvoice)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 transition-colors shadow-sm"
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
                  <option value="Unpaid">Unpaid (Awaiting payment)</option>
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
    </div>
  );
};

export default AdminPaymentsPage;
