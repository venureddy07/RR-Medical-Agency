import React, { useEffect, useState } from 'react';
import { 
  CreditCard, Search, Eye, Download, FileText, 
  TrendingUp, Clock, AlertTriangle, CheckCircle2, 
  HelpCircle, Calendar, RefreshCw, X 
} from 'lucide-react';
import paymentService from '../../services/paymentService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate, formatOverdueDays } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { downloadInvoicePDF, downloadReceiptPDF } from '../../utils/paymentPDF.js';

export const UserPaymentsPage = () => {
  const [invoices, setInvoices] = useState([]);
  const [ledgerData, setLedgerData] = useState({ customer: null, ledger: [] });
  const [activeSubTab, setActiveSubTab] = useState('invoices'); // 'invoices' or 'ledger'
  const [activeStatusTab, setActiveStatusTab] = useState('All'); 
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  
  // Modals
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceDetailsOpen, setInvoiceDetailsOpen] = useState(false);
  const [paymentsList, setPaymentsList] = useState([]);
  
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentMethod: 'UPI',
    transactionReference: '',
    notes: ''
  });
  const [isPaying, setIsPaying] = useState(false);

  const fetchPaymentsData = async () => {
    try {
      setIsLoading(true);
      const invoicesList = await paymentService.getInvoices();
      setInvoices(invoicesList);

      const ledger = await paymentService.getLedger();
      setLedgerData(ledger);
    } catch (err) {
      console.error("Failed to load customer payments details", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentsData();
  }, []);

  // Summary Metrics calculations
  const metrics = React.useMemo(() => {
    const outstandingInvoices = invoices.filter(i => ['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(i.status));
    const paidInvoices = invoices.filter(i => i.status === 'Paid');
    const overdueInvoices = invoices.filter(i => i.status === 'Overdue');
    const partiallyPaidInvoices = invoices.filter(i => i.status === 'Partially Paid');

    const totalOutstanding = outstandingInvoices.reduce((sum, i) => sum + parseFloat(i.balance_amount), 0);
    const totalPaid = invoices.reduce((sum, i) => sum + parseFloat(i.paid_amount || 0), 0);
    
    // Upcoming Due (due within next 7 days, sum)
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    const upcomingDue = outstandingInvoices
      .filter(i => new Date(i.due_date) <= sevenDaysFromNow && new Date(i.due_date) >= new Date())
      .reduce((sum, i) => sum + parseFloat(i.balance_amount), 0);

    return {
      totalOutstanding,
      totalPaid,
      partiallyPaidCount: partiallyPaidInvoices.length,
      overdueCount: overdueInvoices.length,
      overdueAmount: overdueInvoices.reduce((sum, i) => sum + parseFloat(i.balance_amount), 0),
      upcomingDue
    };
  }, [invoices]);

  const filteredInvoices = React.useMemo(() => {
    return invoices.filter(invoice => {
      // Status Filter
      if (activeStatusTab !== 'All') {
        if (activeStatusTab === 'Outstanding') {
          if (!['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(invoice.status)) return false;
        } else if (invoice.status !== activeStatusTab) {
          return false;
        }
      }
      
      // Search Query
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const numberMatch = invoice.invoice_number.toLowerCase().includes(query);
        const orderMatch = String(invoice.order_id).includes(query);
        return numberMatch || orderMatch;
      }
      
      return true;
    });
  }, [invoices, activeStatusTab, searchQuery]);

  const handleViewInvoiceDetails = async (invoice) => {
    try {
      const details = await paymentService.getInvoiceById(invoice.invoice_id);
      setSelectedInvoice(details.invoice);
      setPaymentsList(details.payments);
      setInvoiceDetailsOpen(true);
    } catch (e) {
      console.error("Error fetching invoice details", e);
    }
  };

  const handleRequestExtension = async (invoiceId) => {
    try {
      await paymentService.requestExtension(invoiceId);
      alert("Payment extension request submitted successfully. Our accounting department will review it.");
      // Refresh
      fetchPaymentsData();
      if (selectedInvoice && selectedInvoice.invoice_id === invoiceId) {
        const details = await paymentService.getInvoiceById(invoiceId);
        setSelectedInvoice(details.invoice);
      }
    } catch (e) {
      alert(e.response?.data?.message || "Failed to request extension.");
    }
  };

  const handleOpenPayModal = (invoice) => {
    setSelectedInvoice(invoice);
    setScreenshotFile(null);
    setPaymentForm({
      amount: parseFloat(invoice.balance_amount).toFixed(2),
      paymentMethod: 'UPI',
      transactionReference: `TXN-MOCK-${Math.floor(100000 + Math.random() * 900000)}`,
      notes: ''
    });
    setPayModalOpen(true);
  };

  const handleProcessPayment = async (e) => {
    e.preventDefault();
    setIsPaying(true);
    try {
      const formData = new FormData();
      formData.append('invoiceId', selectedInvoice.invoice_id);
      formData.append('amount', parseFloat(paymentForm.amount));
      formData.append('paymentMethod', paymentForm.paymentMethod);
      formData.append('transactionReference', paymentForm.transactionReference);
      formData.append('notes', paymentForm.notes);
      if (screenshotFile) {
        formData.append('screenshot', screenshotFile);
      }

      await paymentService.submitPortalPayment(formData);
      setPayModalOpen(false);
      setInvoiceDetailsOpen(false);
      setScreenshotFile(null);
      fetchPaymentsData();
      alert("Payment receipt uploaded successfully and is now pending verification.");
    } catch (err) {
      alert(err.response?.data?.message || "Payment proof submission failed.");
    } finally {
      setIsPaying(false);
    }
  };

  const handleDownloadInvoice = (inv) => {
    // Generate Invoice PDF
    const mockFullInvoice = {
      ...inv,
      phone: ledgerData.customer?.phone || 'N/A',
      email: ledgerData.customer?.email || 'N/A',
      gst_number: ledgerData.customer?.gst_number || 'N/A',
      drug_license_number: ledgerData.customer?.drug_license_number || 'N/A',
      contact_person: ledgerData.customer?.contact_person || 'N/A',
      address: ledgerData.customer?.address || '',
      city: ledgerData.customer?.city || '',
      state: ledgerData.customer?.state || '',
      pin_code: ledgerData.customer?.pin_code || ''
    };
    downloadInvoicePDF(mockFullInvoice);
  };

  const handleDownloadReceipt = (inv, payment) => {
    const mockFullInvoice = {
      ...inv,
      phone: ledgerData.customer?.phone || 'N/A',
      email: ledgerData.customer?.email || 'N/A',
      gst_number: ledgerData.customer?.gst_number || 'N/A',
      contact_person: ledgerData.customer?.contact_person || 'N/A'
    };
    downloadReceiptPDF(mockFullInvoice, payment);
  };

  return (
    <div className="space-y-6 animate-slideup text-slate-800 dark:text-slate-100">
      {/* Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Payments & Accounts statement</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Clear outstanding invoices, request due date extensions, or view your running ledger statement.</p>
        </div>
        <button 
          onClick={fetchPaymentsData}
          className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors shadow-sm"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Credit Info Bar */}
      {ledgerData.customer && (
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-blue-200">B2B Account Limit Details</span>
            <h2 className="text-xl font-bold">{ledgerData.customer.business_name}</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 w-full md:w-auto">
            <div className="space-y-0.5">
              <span className="text-[10px] text-blue-200 font-bold uppercase tracking-wider block">Credit Limit</span>
              <span className="text-lg font-bold">{formatCurrency(parseFloat(ledgerData.customer.credit_limit))}</span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-blue-200 font-bold uppercase tracking-wider block">Outstanding Balance</span>
              <span className="text-lg font-bold">{formatCurrency(parseFloat(ledgerData.customer.outstanding_balance))}</span>
            </div>
            <div className="space-y-0.5 col-span-2 sm:col-span-1">
              <span className="text-[10px] text-blue-200 font-bold uppercase tracking-wider block">Available Credit</span>
              <span className="text-lg font-bold text-emerald-300">
                {formatCurrency(Math.max(0, parseFloat(ledgerData.customer.credit_limit) - parseFloat(ledgerData.customer.outstanding_balance)))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Stats summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Outstanding */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-rose-500">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Outstanding</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{formatCurrency(metrics.totalOutstanding)}</h3>
          <p className="text-[10px] text-slate-400 font-medium">Clear balance to maintain active status</p>
        </div>

        {/* Total Paid */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-emerald-500">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Paid</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{formatCurrency(metrics.totalPaid)}</h3>
          <p className="text-[10px] text-slate-400 font-medium">Cumulative paid collections</p>
        </div>

        {/* Partially Paid */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-indigo-500">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Partially Paid</span>
            <Clock className="h-4 w-4" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{metrics.partiallyPaidCount} Invoices</h3>
          <p className="text-[10px] text-slate-400 font-medium">Partial balance remaining</p>
        </div>

        {/* Overdue */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-red-500">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Overdue</span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{formatCurrency(metrics.overdueAmount)}</h3>
          <p className="text-[10px] text-red-500 font-semibold">{metrics.overdueCount} Overdue Invoices</p>
        </div>

        {/* Upcoming Due */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-blue-500">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Upcoming Due</span>
            <Calendar className="h-4 w-4" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{formatCurrency(metrics.upcomingDue)}</h3>
          <p className="text-[10px] text-slate-400 font-medium">Due in next 7 days</p>
        </div>
      </div>

      {/* Module Tabs (Invoices vs Ledger) */}
      <div className="flex border-b border-slate-200 dark:border-slate-700">
        <button
          onClick={() => setActiveSubTab('invoices')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${activeSubTab === 'invoices' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          Invoices & Payments
        </button>
        <button
          onClick={() => setActiveSubTab('ledger')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${activeSubTab === 'ledger' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          Customer Ledger Statement
        </button>
      </div>

      {/* INVOICES SUB TAB VIEW */}
      {activeSubTab === 'invoices' && (
        <div className="space-y-6">
          {/* Filters & search */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            {/* Status tabs */}
            <div className="flex flex-wrap gap-2">
              {['All', 'Outstanding', 'Paid', 'Partially Paid', 'Overdue', 'Cancelled'].map(status => (
                <button
                  key={status}
                  onClick={() => setActiveStatusTab(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    activeStatusTab === status
                      ? 'bg-brand-blue text-white border-brand-blue shadow-sm'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative w-full md:w-80">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Invoice or Order ID..."
                className="w-full pl-9 pr-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-850 focus:outline-none focus:ring-1 focus:ring-brand-blue"
              />
            </div>
          </div>

          {/* Invoices List Table */}
          {isLoading ? (
            <div className="flex py-20 items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-16 text-center text-slate-400">
              <FileText className="h-12 w-12 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold">No invoices found matching current criteria.</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="px-6 py-4">Invoice Number</th>
                      <th className="px-6 py-4">Order Number</th>
                      <th className="px-6 py-4">Invoice Date</th>
                      <th className="px-6 py-4">Due Date</th>
                      <th className="px-6 py-4 text-right">Total Amount</th>
                      <th className="px-6 py-4 text-right">Paid</th>
                      <th className="px-6 py-4 text-right">Balance</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-750">
                    {filteredInvoices.map((invoice) => (
                      <tr key={invoice.invoice_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-800 dark:text-slate-100">{invoice.invoice_number}</td>
                        <td className="px-6 py-4 font-semibold text-slate-500">#{invoice.order_id}</td>
                        <td className="px-6 py-4 text-slate-500">{formatDate(invoice.invoice_date).split(',')[0]}</td>
                        <td className="px-6 py-4 text-slate-500 font-medium">
                          <div>{formatDate(invoice.due_date).split(',')[0]}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Term: {invoice.credit_period || 30} Days</div>
                          <div className={`text-[10px] font-bold mt-0.5 ${invoice.status === 'Paid' ? 'text-green-600 font-medium' : (invoice.status === 'Overdue' ? 'text-red-500 font-bold' : 'text-blue-500 font-bold')}`}>
                            {formatOverdueDays(invoice.due_date, invoice.status)}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-slate-800 dark:text-slate-100">{formatCurrency(parseFloat(invoice.total_amount))}</td>
                        <td className="px-6 py-4 text-right text-slate-500 font-semibold">{formatCurrency(parseFloat(invoice.paid_amount || 0))}</td>
                        <td className="px-6 py-4 text-right font-bold text-slate-800 dark:text-slate-100">
                          {parseFloat(invoice.balance_amount) > 0 ? (
                            <span className="text-slate-800 dark:text-slate-100">{formatCurrency(parseFloat(invoice.balance_amount))}</span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={invoice.status} />
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleViewInvoiceDetails(invoice)}
                              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
                              title="View Invoice Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDownloadInvoice(invoice)}
                              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
                              title="Download PDF Invoice"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            {['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(invoice.status) && (
                              <button
                                onClick={() => handleOpenPayModal(invoice)}
                                className="px-2.5 py-1 bg-brand-accent hover:bg-blue-700 text-white rounded text-[10px] font-bold shadow-sm transition-colors"
                              >
                                Submit Payment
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

      {/* CUSTOMER LEDGER STATEMENT SUB TAB */}
      {activeSubTab === 'ledger' && (
        <div className="space-y-6">
          <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-5 flex justify-between items-center flex-wrap gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Wholesale Account Ledger</h2>
              <p className="text-[11px] text-slate-500">Running ledger statement of debits (invoiced orders) and credits (portal/bank collections).</p>
            </div>
            {ledgerData.ledger?.length > 0 && (
              <button 
                onClick={() => {
                  // Mock export CSV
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
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-600 transition-colors shadow-sm"
              >
                <Download className="h-3.5 w-3.5" /> Export Ledger CSV
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="flex py-20 items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
            </div>
          ) : ledgerData.ledger?.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-16 text-center text-slate-400">
              <TrendingUp className="h-12 w-12 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold">Your account ledger statement is empty.</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Invoice Number</th>
                      <th className="px-6 py-4 text-right">Debit (Increase Due)</th>
                      <th className="px-6 py-4 text-right">Credit (Payments)</th>
                      <th className="px-6 py-4 text-right">Balance</th>
                      <th className="px-6 py-4 text-center">Payment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-750">
                    {ledgerData.ledger.map((entry) => {
                      const getInvoiceNumberFromDesc = (desc) => {
                        const match = desc.match(/INV-\d+/i);
                        return match ? match[0] : 'N/A';
                      };
                      const getInvoiceStatus = (desc) => {
                        const invNum = getInvoiceNumberFromDesc(desc);
                        if (invNum === 'N/A') return '-';
                        const inv = invoices.find(i => i.invoice_number === invNum);
                        return inv ? inv.status : '-';
                      };
                      return (
                        <tr key={entry.ledger_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-6 py-4 text-slate-500">{formatDate(entry.date)}</td>
                          <td className="px-6 py-4 font-semibold text-slate-700 dark:text-slate-300">
                            {getInvoiceNumberFromDesc(entry.description)}
                            <span className="text-[10px] text-slate-400 block font-normal mt-0.5">{entry.description}</span>
                          </td>
                          <td className="px-6 py-4 text-right font-medium text-rose-600">
                            {parseFloat(entry.debit) > 0 ? `+${formatCurrency(parseFloat(entry.debit))}` : '-'}
                          </td>
                          <td className="px-6 py-4 text-right font-medium text-emerald-600">
                            {parseFloat(entry.credit) > 0 ? `-${formatCurrency(parseFloat(entry.credit))}` : '-'}
                          </td>
                          <td className="px-6 py-4 text-right font-bold text-slate-800 dark:text-slate-100">
                            {formatCurrency(parseFloat(entry.balance))}
                          </td>
                          <td className="px-6 py-4 text-center">
                            {getInvoiceStatus(entry.description) !== '-' ? (
                              <StatusBadge status={getInvoiceStatus(entry.description)} />
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DETAILS DRAWER MODAL */}
      {selectedInvoice && (
        <Modal 
          isOpen={invoiceDetailsOpen} 
          onClose={() => setInvoiceDetailsOpen(false)}
          title={`Invoice Statement Details: ${selectedInvoice.invoice_number}`}
        >
          <div className="space-y-6 text-slate-800 dark:text-slate-200">
            {/* Summary details */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-xs">
              <div>
                <p className="text-slate-400 font-medium">Invoice Number</p>
                <p className="font-bold text-sm text-slate-800 dark:text-slate-100">{selectedInvoice.invoice_number}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Order Reference</p>
                <p className="font-semibold text-brand-blue">Order #{selectedInvoice.order_id}</p>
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
              <div>
                <p className="text-slate-400 font-medium">Credit Period</p>
                <p className="font-semibold">{selectedInvoice.credit_period || 30} Days</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Outstanding Amount</p>
                <p className="font-semibold">{formatCurrency(parseFloat(selectedInvoice.outstanding_amount || selectedInvoice.balance_amount))}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Days Overdue / Remaining</p>
                <p className={`font-bold ${selectedInvoice.status === 'Overdue' ? 'text-red-500' : 'text-blue-500'}`}>
                  {formatOverdueDays(selectedInvoice.due_date, selectedInvoice.status)}
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Late Fee (Future Ready)</p>
                <p className="font-semibold text-slate-400">₹0.00 (Late charges disabled)</p>
              </div>
              <div className="col-span-2 border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between items-center mt-1">
                <div>
                  <p className="text-slate-400 font-medium">Payment Status</p>
                  <StatusBadge status={selectedInvoice.status} />
                </div>
                <div className="text-right">
                  <p className="text-slate-400 font-medium">Balance Due</p>
                  <p className="text-sm font-bold text-rose-500">{formatCurrency(parseFloat(selectedInvoice.balance_amount))}</p>
                </div>
              </div>
            </div>

            {/* Financial breakdown table */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Financial Breakdown</h4>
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
                  <div className="font-medium text-slate-700 dark:text-slate-300 text-emerald-600">Total Collections/Paid</div>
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

            {/* Payment history timeline */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Collection Payments History</h4>
              {paymentsList.length === 0 ? (
                <p className="text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-lg">
                  No payment transactions recorded for this invoice yet.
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

            {/* Actions */}
            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              {['Pending', 'Partially Paid', 'Overdue', 'Rejected'].includes(selectedInvoice.status) && (
                <>
                  {!selectedInvoice.payment_extension_requested ? (
                    <button
                      onClick={() => handleRequestExtension(selectedInvoice.invoice_id)}
                      className="px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 transition-colors shadow-sm"
                    >
                      Request Due Extension
                    </button>
                  ) : (
                    <span className="px-3 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-[10px] font-bold uppercase tracking-wider">
                      Extension Requested
                    </span>
                  )}
                  <button
                    onClick={() => handleOpenPayModal(selectedInvoice)}
                    className="px-5 py-2 bg-brand-accent hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors"
                  >
                    Submit Payment
                  </button>
                </>
              )}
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

      {/* MOCK PAYMENT ACTION MODAL */}
      {selectedInvoice && (
        <Modal 
          isOpen={payModalOpen} 
          onClose={() => setPayModalOpen(false)}
          title={`Secure Portal Payment Clearance: ${selectedInvoice.invoice_number}`}
        >
          <form onSubmit={handleProcessPayment} className="space-y-5 text-slate-800 dark:text-slate-200">
            <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl text-xs space-y-1.5">
              <p className="text-slate-400 font-medium">B2B Order Reference: <strong className="text-brand-blue">#Order-${selectedInvoice.order_id}</strong></p>
              <p className="text-slate-400 font-medium">Invoice Total: <strong className="text-slate-700 dark:text-slate-300">{formatCurrency(parseFloat(selectedInvoice.total_amount))}</strong></p>
              <p className="text-slate-400 font-medium text-red-500">Remaining Balance: <strong>{formatCurrency(parseFloat(selectedInvoice.balance_amount))}</strong></p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Clearance Amount (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  max={parseFloat(selectedInvoice.balance_amount)}
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-bold"
                  placeholder="e.g. 50000.00"
                />
                <p className="text-[10px] text-slate-400 mt-1">Maximum value allowed: {formatCurrency(parseFloat(selectedInvoice.balance_amount))}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Mock Payment Method</label>
                <select
                  value={paymentForm.paymentMethod}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-semibold"
                >
                  <option value="UPI">UPI Transaction (Instant QR)</option>
                  <option value="Bank Transfer">NEFT/RTGS Bank Transfer</option>
                  <option value="Credit Card">Corporate Credit Card</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Transaction Reference Number</label>
                <input
                  type="text"
                  required
                  value={paymentForm.transactionReference}
                  onChange={(e) => setPaymentForm({ ...paymentForm, transactionReference: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50 font-mono"
                  placeholder="e.g. UTR184710484729"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Payment screenshot / PDF proof</label>
                <input
                  type="file"
                  required
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(e) => setScreenshotFile(e.target.files[0])}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50"
                />
                <p className="text-[10px] text-slate-400 mt-1">Accepted formats: JPG, PNG, PDF. Max size: 10MB.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Notes / Additional description</label>
                <textarea
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  rows={2}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-slate-50"
                  placeholder="e.g. Deposited via HDFC bank branch cash counter"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end border-t border-slate-200 dark:border-slate-700 pt-4 mt-4">
              <button
                type="submit"
                disabled={isPaying}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-colors disabled:opacity-50"
              >
                {isPaying ? "Processing Secure Payment..." : "Submit Payment Clearance"}
              </button>
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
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

export default UserPaymentsPage;
