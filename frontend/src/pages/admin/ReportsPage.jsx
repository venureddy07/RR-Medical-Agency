import React, { useEffect, useState } from 'react';
import { FileText, TrendingUp, BarChart2, Star, Calendar, Eye, Download, Search, X, RefreshCw, Layers, Gift } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import useAuth from '../../hooks/useAuth.js';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import apiService from '../../services/api.js';
import offerService from '../../services/offerService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import DataTable from '../../components/ui/DataTable.jsx';
import Modal from '../../components/ui/Modal.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { downloadInvoicePDF } from '../../utils/invoicePDF.js';

export const ReportsPage = () => {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [activeReport, setActiveReport] = useState('sales'); // 'sales', 'medicines', 'customers', 'discounts'
  const [salesSummary, setSalesSummary] = useState(null);
  const [discountSummary, setDiscountSummary] = useState(null);
  const [discountedOrders, setDiscountedOrders] = useState([]);
  const [topDiscountedCustomers, setTopDiscountedCustomers] = useState([]);
  const [offersReportData, setOffersReportData] = useState(null);
  const [reportData, setReportData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Date & Filter States for Invoices
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterOrderId, setFilterOrderId] = useState('');
  const [filterStatus, setFilterStatus] = useState(''); // default to all statuses so newly accepted invoices are immediately visible
  const [searchQuery, setSearchQuery] = useState('');

  // Invoice Modal State
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  const loadReport = async () => {
    try {
      setIsLoading(true);
      if (activeReport === 'sales') {
        const params = {
          startDate,
          endDate,
          customer: filterCustomer,
          orderId: filterOrderId,
          status: filterStatus || undefined,
          search: searchQuery
        };
        const res = await apiService.get('/reports/sales', { params });
        setReportData(res.data.orders);
        setSalesSummary(res.data.summary);
      } else if (activeReport === 'medicines') {
        const res = await apiService.get('/reports/top-medicines');
        setReportData(res.data);
      } else if (activeReport === 'customers') {
        const res = await apiService.get('/reports/customer-purchases');
        setReportData(res.data);
      } else if (activeReport === 'discounts') {
        const res = await apiService.get('/reports/discounts', { params: { startDate, endDate } });
        setDiscountSummary(res.data.summary);
        setDiscountedOrders(res.data.discountedOrders);
        setTopDiscountedCustomers(res.data.topDiscountedCustomers);
      } else if (activeReport === 'offers') {
        const res = await offerService.getReport({ startDate, endDate });
        setOffersReportData(res);
      }
    } catch (e) {
      console.error("Failed to load reports", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [activeReport, startDate, endDate, filterStatus]);

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    setFilterCustomer('');
    setFilterOrderId('');
    setFilterStatus('DELIVERED');
    setSearchQuery('');
    loadReport();
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadReport();
  };

  const handleViewInvoice = async (orderId) => {
    try {
      setInvoiceLoading(true);
      const res = await apiService.get(`/orders/${orderId}`);
      setSelectedInvoice(res.data);
      setInvoiceOpen(true);
    } catch (err) {
      console.error("Failed to load invoice details", err);
    } finally {
      setInvoiceLoading(false);
    }
  };

  const handleExportCSV = (data, filename = 'export.csv') => {
    if (!data || data.length === 0) {
      alert("No data available to export.");
      return;
    }
    const headers = Object.keys(data[0]);
    const csvRows = [];
    csvRows.push(headers.join(','));
    for (const row of data) {
      const values = headers.map(header => {
        const escaped = ('' + (row[header] ?? '')).replace(/"/g, '\\"');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }
    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPDF = async (orderId) => {
    try {
      const res = await apiService.get(`/orders/${orderId}`);
      const { order, items, allocations } = res.data;
      downloadInvoicePDF(order, items, allocations);
    } catch (err) {
      console.error("Failed to download invoice PDF", err);
    }
  };

  const salesColumns = [
    { header: 'Order ID', accessor: 'order_id', cell: (row) => <span className="font-bold font-mono">#ORD-{row.order_id}</span> },
    { header: 'Invoice Number', cell: (row) => <span className="font-mono text-xs text-slate-500 font-semibold">{row.invoice_number || `INV-${String(row.order_id).padStart(6, '0')}`}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => <span className="font-semibold text-slate-800">{row.business_name}</span> },
    { header: 'Entity Type', accessor: 'business_type', cell: (row) => <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-500 font-bold uppercase">{row.business_type}</span> },
    { header: 'Date', accessor: 'order_date', cell: (row) => <span className="text-xs text-slate-400 font-semibold">{row.order_date.split('T')[0]}</span> },
    { header: 'Status', accessor: 'status', cell: (row) => <StatusBadge status={row.status} /> },
    { header: 'Total (Incl GST)', accessor: 'total_amount', cell: (row) => <span className="font-bold text-brand-accent">{formatCurrency(row.total_amount)}</span> },
    { 
      header: 'Invoice Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleViewInvoice(row.order_id)}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-brand-blue transition-colors"
            title="View Invoice"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            onClick={() => handleDownloadPDF(row.order_id)}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-green-600 transition-colors"
            title="Download PDF"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      ) 
    }
  ];

  const medicineColumns = [
    { header: 'Rank', cell: (row, idx, paginatedIdx) => <span className="font-bold text-brand-accent">#{paginatedIdx + 1}</span> },
    { header: 'Medicine Name', accessor: 'medicine_name', cell: (row) => (
      <div>
        <span className="font-semibold text-slate-800">{row.medicine_name}</span>
        <span className="block text-[10px] text-slate-400 font-mono">{row.brand_name}</span>
      </div>
    ) },
    { header: 'Manufacturer', accessor: 'manufacturer', cell: (row) => <span className="text-xs text-slate-500">{row.manufacturer}</span> },
    { header: 'Category', accessor: 'category', cell: (row) => <span className="text-xs text-slate-500">{row.category}</span> },
    { header: 'Wholesale Price', accessor: 'wholesale_price', cell: (row) => <span className="font-medium text-slate-600">{formatCurrency(row.wholesale_price)}</span> },
    { header: 'Total Packs Sold', accessor: 'total_quantity_sold', cell: (row) => <span className="font-bold text-slate-700">{row.total_quantity_sold} Packs</span> },
    { header: 'Total Revenue (₹)', accessor: 'total_revenue', cell: (row) => <span className="font-bold text-success">{formatCurrency(row.total_revenue)}</span> }
  ];

  const customerColumns = [
    { header: 'Rank', cell: (row, idx, paginatedIdx) => <span className="font-bold text-brand-accent">#{paginatedIdx + 1}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => <span className="font-bold text-slate-800">{row.business_name}</span> },
    { header: 'Business Type', accessor: 'business_type', cell: (row) => <span className="text-xs text-slate-500">{row.business_type}</span> },
    { header: 'City', accessor: 'city' },
    { header: 'Total Orders', accessor: 'order_count', cell: (row) => <span className="font-semibold text-slate-500">{row.order_count} orders</span> },
    { header: 'Cumulative Purchase (₹)', accessor: 'total_purchase', cell: (row) => <span className="font-bold text-success">{formatCurrency(row.total_purchase)}</span> }
  ];

  const discountedOrdersColumns = [
    { header: 'Order ID', accessor: 'order_id', cell: (row) => <span className="font-bold">#{row.order_id}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => <span className="font-semibold text-slate-800">{row.business_name}</span> },
    { header: 'Customer Type', accessor: 'customer_type', cell: (row) => <span className="text-xs font-semibold text-slate-500">{row.customer_type}</span> },
    { header: 'Subtotal', accessor: 'subtotal', cell: (row) => <span>{formatCurrency(row.subtotal)}</span> },
    { header: 'Discount (%)', accessor: 'discount_percentage', cell: (row) => <span className="text-emerald-600 font-bold">{row.discount_percentage}%</span> },
    { header: 'Discount Amt', accessor: 'discount_amount', cell: (row) => <span className="text-emerald-600 font-bold">-{formatCurrency(row.discount_amount)}</span> },
    { header: 'Discount Type', accessor: 'discount_type', cell: (row) => <span className="text-xs text-slate-500">{row.discount_type}</span> },
    { header: 'Total (Incl GST)', accessor: 'total_amount', cell: (row) => <span className="font-bold text-brand-accent">{formatCurrency(row.total_amount)}</span> }
  ];

  const topDiscountedCustomersColumns = [
    { header: 'Rank', cell: (row, idx, paginatedIdx) => <span className="font-bold text-brand-accent">#{paginatedIdx + 1}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => <span className="font-bold text-slate-800">{row.business_name}</span> },
    { header: 'Customer Type', accessor: 'customer_type', cell: (row) => <span className="text-xs text-slate-500">{row.customer_type}</span> },
    { header: 'Orders Placed', accessor: 'total_orders', cell: (row) => <span className="font-semibold text-slate-500">{row.total_orders} orders</span> },
    { header: 'Total Discounts Received', accessor: 'total_discounts_received', cell: (row) => <span className="font-bold text-emerald-600">{formatCurrency(row.total_discounts_received)}</span> }
  ];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Business Analytics & Reports</h1>
          <p className="text-xs text-slate-500 font-medium">B2B purchase sheets and top selling analytics sorted using backend **Merge Sort**.</p>
        </div>
        <button
          onClick={loadReport}
          disabled={isLoading}
          className="self-start flex items-center gap-1.5 bg-white border border-slate-200 hover:border-slate-350 shadow-sm rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors"
        >
          <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Report
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'sales', name: 'Invoice Sales Sheet', icon: TrendingUp, roles: ['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'] },
          { id: 'medicines', name: 'Top Selling Products', icon: Star, roles: ['SUPER_ADMIN', 'ADMIN', 'INVENTORY_MANAGER'] },
          { id: 'customers', name: 'Top Purchasing Clients', icon: BarChart2, roles: ['SUPER_ADMIN', 'ADMIN'] },
          { id: 'discounts', name: 'B2B Discount Report', icon: FileText, roles: ['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'] },
          { id: 'offers', name: 'B2B Offers Report', icon: Gift, roles: ['SUPER_ADMIN', 'ADMIN'] }
        ].filter(tab => tab.roles.includes(user?.role)).map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => { setActiveReport(tab.id); }}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all ${activeReport === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
            >
              <Icon className="h-4 w-4" />
              {tab.name}
            </button>
          );
        })}
      </div>

      {/* Reports Filter Card */}
      {activeReport === 'sales' && (
        <form onSubmit={handleSearchSubmit} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {/* Search customer/order ID/invoice */}
            <div className="md:col-span-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Search Keywords</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Search by Customer Name, Order ID, Invoice Number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-semibold text-slate-700"
                />
                <button
                  type="submit"
                  className="bg-brand-accent hover:bg-brand-accent/90 text-white font-bold rounded-lg px-4 py-2 text-xs transition-colors flex items-center gap-1 shrink-0"
                >
                  <Search className="h-3.5 w-3.5" /> Find
                </button>
              </div>
            </div>

            {/* Filter by Customer */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Filter by Customer</label>
              <input
                type="text"
                placeholder="Enter client name or ID..."
                value={filterCustomer}
                onChange={(e) => setFilterCustomer(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>

            {/* Filter by Status */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Order Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-semibold"
              >
                <option value="">All Statuses</option>
                <option value="NEW">NEW</option>
                <option value="APPROVED">APPROVED / ACCEPTED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="DISPATCHED">DISPATCHED</option>
                <option value="DELIVERED">DELIVERED</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100 pt-4 items-end">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 font-semibold">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 font-semibold">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Order ID</label>
                <input
                  type="text"
                  placeholder="e.g. 1056"
                  value={filterOrderId}
                  onChange={(e) => setFilterOrderId(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-mono"
                />
              </div>
              <button
                type="button"
                onClick={handleClearFilters}
                className="bg-slate-100 hover:bg-slate-200 text-slate-500 p-2 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors"
                title="Reset Filters"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Date filter fallback for discounts */}
      {activeReport === 'discounts' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-sm max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
            />
          </div>
        </div>
      )}

      {/* Date filter fallback for offers */}
      {activeReport === 'offers' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-sm max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
            />
          </div>
        </div>
      )}

      {/* Aggregated KPI panel for Sales */}
      {activeReport === 'sales' && salesSummary && !isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Sales Revenue</span>
            <span className="text-xl font-bold text-brand-accent block mt-1">{formatCurrency(salesSummary.totalSales)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Delivered Orders</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{salesSummary.totalOrders} Orders</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Average Order Value</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{formatCurrency(salesSummary.avgOrderValue)}</span>
          </div>
        </div>
      )}

      {/* Aggregated KPI panel for Discounts */}
      {activeReport === 'discounts' && discountSummary && !isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Discounts Given</span>
            <span className="text-xl font-bold text-emerald-600 block mt-1">{formatCurrency(discountSummary.totalDiscountsGiven)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Discounted Orders</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{discountSummary.discountedOrdersCount} Orders</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Revenue Post-Discount</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{formatCurrency(discountSummary.totalRevenuePostDiscount)}</span>
          </div>
        </div>
      )}

      {/* Aggregated KPI panel for Offers */}
      {activeReport === 'offers' && offersReportData && !isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today's Offers Cost</span>
            <span className="text-xl font-bold text-emerald-700 block mt-1">{formatCurrency(offersReportData.kpis.todayCost)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Monthly Offers Cost</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{formatCurrency(offersReportData.kpis.monthlyCost)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Yearly Offers Cost</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{formatCurrency(offersReportData.kpis.yearlyCost)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Offers Applied</span>
            <span className="text-xl font-bold text-slate-700 block mt-1">{offersReportData.kpis.totalCount} Gifts</span>
          </div>
        </div>
      )}

      {/* Chart Representation for Top Selling Medicines */}
      {activeReport === 'medicines' && reportData.length > 0 && !isLoading && (
        <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-4">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Top Selling Medicines Revenue Chart</h3>
          <div className="h-60 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData.slice(0, 5)}>
                <CartesianGrid stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="medicine_name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <Tooltip 
                  contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} 
                  itemStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}} 
                  labelStyle={theme === 'dark' ? { color: '#CBD5E1' } : {}}
                />
                <Bar dataKey="total_revenue" name="Total Revenue (₹)" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Data tables */}
      <div className="animate-slideup">
        {activeReport === 'sales' && (
          <DataTable
            columns={salesColumns}
            data={reportData}
            isLoading={isLoading}
            emptyMessage="No sales recorded in the selected period."
          />
        )}

        {activeReport === 'medicines' && (
          <DataTable
            columns={medicineColumns}
            data={reportData.map((row, idx) => ({ ...row, rank: idx }))}
            isLoading={isLoading}
            emptyMessage="No medicine sales recorded."
          />
        )}

        {activeReport === 'customers' && (
          <DataTable
            columns={customerColumns}
            data={reportData.map((row, idx) => ({ ...row, rank: idx }))}
            isLoading={isLoading}
            emptyMessage="No B2B purchases recorded."
          />
        )}

        {activeReport === 'discounts' && (
          <div className="space-y-8">
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3 uppercase tracking-wider">Top Discounted Clients</h3>
              <DataTable
                columns={topDiscountedCustomersColumns}
                data={topDiscountedCustomers}
                isLoading={isLoading}
                emptyMessage="No clients received discounts in this period."
              />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-3 uppercase tracking-wider">Discounted Wholesale Orders</h3>
              <DataTable
                columns={discountedOrdersColumns}
                data={discountedOrders}
                isLoading={isLoading}
                emptyMessage="No orders had discounts applied in this period."
              />
            </div>
          </div>
        )}

        {activeReport === 'offers' && offersReportData && (
          <div className="space-y-8 animate-slideup">
            {/* Export buttons row */}
            <div className="flex justify-end gap-3 bg-white p-3 border border-slate-200 rounded-xl shadow-sm">
              <button
                type="button"
                onClick={() => {
                  const dataToExport = offersReportData.offersLog.map(log => ({
                    'Date': formatDate(log.created_at).split(',')[0],
                    'Order ID': `#${log.order_id}`,
                    'Customer': log.business_name,
                    'Complimentary Item': log.medicine_name,
                    'Quantity (Packs)': log.quantity,
                    'Estimated Cost (INR)': log.estimated_cost,
                    'Offer Type': (log.rule_type === 'CUSTOM' || log.offer_config_id === null) ? 'Custom' : 'Automatic',
                    'Reason': log.reason,
                    'Notes': log.notes,
                    'Applied By': log.applied_by_name
                  }));
                  handleExportCSV(dataToExport, 'B2B_Complimentary_Offers_Report.csv');
                }}
                className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-sm transition-all"
              >
                <Download className="h-4 w-4" /> Export CSV Log
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1 bg-slate-600 hover:bg-slate-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-sm transition-all"
              >
                <FileText className="h-4 w-4" /> Print PDF Summary
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Customer-wise */}
              <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-brand-accent" /> Top Loyal Customers (Offers Count)
                </h3>
                <DataTable
                  columns={[
                    { header: 'Business Name', accessor: 'business_name' },
                    { header: 'Gifts Received', accessor: 'count', render: (val) => `${val} times` },
                    { header: 'Total Value', accessor: 'totalCost', render: (val) => formatCurrency(val) }
                  ]}
                  data={offersReportData.customerWise}
                  isLoading={isLoading}
                  emptyMessage="No customer records available."
                />
              </div>

              {/* Medicine-wise */}
              <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Gift className="h-4 w-4 text-emerald-600" /> Most Frequently Gifted Items
                </h3>
                <DataTable
                  columns={[
                    { header: 'Medicine Name', accessor: 'medicine_name' },
                    { header: 'Total Packs', accessor: 'totalQty', render: (val) => `${val} Packs` },
                    { header: 'Total Cost Value', accessor: 'totalCost', render: (val) => formatCurrency(val) }
                  ]}
                  data={offersReportData.medicineWise}
                  isLoading={isLoading}
                  emptyMessage="No medicine records available."
                />
              </div>
            </div>

            {/* Complete Offers Audit Log */}
            <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                Offers & Complimentary Gifts Audit Log
              </h3>
              <DataTable
                columns={[
                  { header: 'Date', accessor: 'created_at', render: (val) => formatDate(val).split(',')[0] },
                  { header: 'Order ID', accessor: 'order_id', render: (val) => `#${val}` },
                  { header: 'Customer Client', accessor: 'business_name' },
                  { header: 'Gifted Product', accessor: 'medicine_name' },
                  { header: 'Qty', accessor: 'quantity', render: (val) => `${val} Packs` },
                  { header: 'Cost Value', accessor: 'estimated_cost', render: (val) => formatCurrency(val) },
                  { header: 'Offer Type', accessor: 'offer_config_id', render: (val, row) => (row.rule_type === 'CUSTOM' || val === null) ? 'Custom' : 'Automatic' },
                  { header: 'Reason', accessor: 'reason' },
                  { header: 'Applied By', accessor: 'applied_by_name' }
                ]}
                data={offersReportData.offersLog}
                isLoading={isLoading}
                emptyMessage="No offers logs found for the selected period."
              />
            </div>
          </div>
        )}
      </div>

      {/* Professional Tax Invoice View Modal */}
      <Modal
        isOpen={invoiceOpen}
        onClose={() => { setInvoiceOpen(false); setSelectedInvoice(null); }}
        title="B2B Wholesale Tax Invoice"
        size="lg"
      >
        {selectedInvoice && (
          <div className="space-y-6 text-slate-800 text-xs animate-slideup p-2 font-semibold">
            {/* Invoice Header */}
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">RR MEDICAL AGENCY</h2>
                <p className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">Wholesale Medical Distribution</p>
                <p className="text-[9px] text-slate-500 mt-1">Regd Office: B-12, Sector-6, Noida, UP - 201301</p>
              </div>
              <div className="text-right">
                <span className="inline-block bg-brand-blue/10 px-2 py-1 rounded text-xs text-brand-blue font-bold tracking-wider mb-2">TAX INVOICE</span>
                <p className="text-slate-400">Invoice Number: <strong className="text-slate-800 font-mono">{selectedInvoice.order.invoice_number || `INV-${String(selectedInvoice.order.order_id).padStart(6, '0')}`}</strong></p>
                <p className="text-slate-400">Order ID: <strong className="text-slate-800 font-mono">#ORD-{selectedInvoice.order.order_id}</strong></p>
              </div>
            </div>

            {/* Metadata Info (Grid) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 border border-slate-100 rounded-xl p-4">
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-bold">Order Date</span>
                <span className="block font-bold text-slate-700 mt-0.5">{selectedInvoice.order.order_date.split('T')[0]}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-bold">Order Time</span>
                <span className="block font-bold text-slate-700 mt-0.5">{selectedInvoice.order.order_date.split('T')[1]?.substring(0, 5)}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-bold">Approval Date</span>
                <span className="block font-bold text-slate-700 mt-0.5">{selectedInvoice.order.approved_at ? selectedInvoice.order.approved_at.split('T')[0] : 'N/A'}</span>
              </div>
              <div>
                <span className="text-[9px] text-slate-400 uppercase font-bold">Invoice Generated</span>
                <span className="block font-bold text-slate-700 mt-0.5">{new Date().toLocaleDateString()}</span>
              </div>
            </div>

            {/* Customer Details section */}
            <div className="border border-slate-200 rounded-xl p-4">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Customer Details</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <p className="text-slate-400">Business Name: <strong className="text-slate-800">{selectedInvoice.order.business_name}</strong></p>
                  <p className="text-slate-400">Owner Name: <strong className="text-slate-800">{selectedInvoice.order.contact_person}</strong></p>
                  <p className="text-slate-400">Customer ID: <strong className="text-slate-800">#C-{selectedInvoice.order.customer_id}</strong></p>
                  {selectedInvoice.order.gst_number && <p className="text-slate-400">GST Number: <strong className="text-slate-800 font-mono">{selectedInvoice.order.gst_number}</strong></p>}
                  {selectedInvoice.order.drug_license_number && <p className="text-slate-400">Drug License: <strong className="text-slate-800 font-mono">{selectedInvoice.order.drug_license_number}</strong></p>}
                </div>
                <div className="space-y-1.5">
                  <p className="text-slate-400">Phone: <strong className="text-slate-800">{selectedInvoice.order.phone}</strong></p>
                  <p className="text-slate-400">Email: <strong className="text-slate-800 font-mono">{selectedInvoice.order.email}</strong></p>
                  <p className="text-slate-400">Delivery Address:</p>
                  <p className="text-slate-700 leading-relaxed font-semibold">{selectedInvoice.order.address}, {selectedInvoice.order.city}, {selectedInvoice.order.state} - {selectedInvoice.order.pin_code}</p>
                </div>
              </div>
            </div>

            {/* Order Items Table */}
            <div className="space-y-2">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Order Details</h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase">
                      <th className="px-4 py-3">Medicine Name</th>
                      <th className="px-4 py-3">Batch Number</th>
                      <th className="px-4 py-3">Expiry Date</th>
                      <th className="px-4 py-3 text-center">Quantity</th>
                      <th className="px-4 py-3">Unit Price</th>
                      <th className="px-4 py-3 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-semibold">
                    {selectedInvoice.items.map((item) => {
                      const itemAlloc = selectedInvoice.allocations.filter(a => a.medicine_id === item.medicine_id);
                      const batchNo = itemAlloc.map(a => a.batch_number).join(', ') || 'N/A';
                      const expiry = itemAlloc.map(a => a.expiry_date ? a.expiry_date.split('T')[0] : '').filter(Boolean).join(', ') || 'N/A';

                      return (
                        <tr key={item.order_item_id}>
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-800 block">{item.medicine_name}</span>
                            <span className="block text-[10px] text-slate-400">{item.brand_name}</span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{batchNo}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">{expiry}</td>
                          <td className="px-4 py-3 text-center">{item.quantity} Packs</td>
                          <td className="px-4 py-3">{formatCurrency(item.unit_price)}</td>
                          <td className="px-4 py-3 text-right font-bold text-slate-800">{formatCurrency(item.subtotal)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial Summary (Totals) */}
            <div className="flex flex-col items-end border-t border-slate-200 pt-4 space-y-1.5">
              <div className="flex justify-between w-64 text-slate-500 font-semibold">
                <span>Subtotal:</span>
                <span className="font-bold text-slate-800">{formatCurrency(selectedInvoice.order.subtotal)}</span>
              </div>
              {parseFloat(selectedInvoice.order.discount_amount) > 0 && (
                <div className="flex justify-between w-64 text-emerald-600 font-semibold">
                  <span>Discount ({selectedInvoice.order.discount_percentage}%):</span>
                  <span className="font-bold">-{formatCurrency(selectedInvoice.order.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between w-64 text-slate-500 font-semibold">
                <span>GST:</span>
                <span className="font-bold text-slate-800">{formatCurrency(selectedInvoice.order.gst_amount)}</span>
              </div>
              <div className="flex justify-between w-64 text-slate-500 font-semibold">
                <span>Delivery Charges:</span>
                <span className="font-bold text-emerald-600">₹0.00 (Free)</span>
              </div>
              <div className="flex justify-between w-64 text-sm font-bold border-t border-slate-100 pt-2 text-slate-900">
                <span>Grand Total:</span>
                <span className="text-brand-accent">{formatCurrency(selectedInvoice.order.total_amount)}</span>
              </div>
            </div>

            {/* Order Info & Processing metadata */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Order Information</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold">Approved By</span>
                  <span className="font-bold text-slate-700 mt-0.5">{selectedInvoice.order.approved_by || 'System Auto-Processor'}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold">Approved Role</span>
                  <span className="font-bold text-slate-700 mt-0.5">{selectedInvoice.order.approved_role || 'Auto-System'}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold">Order Status</span>
                  <span className="font-bold text-slate-700 mt-0.5">{selectedInvoice.order.status}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-bold">Payment Status</span>
                  <span className="font-bold text-slate-700 mt-0.5">{selectedInvoice.order.status === 'DELIVERED' ? 'Settled' : 'Pending'}</span>
                </div>
              </div>
            </div>

            {/* Footer and PDF Trigger */}
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <p className="text-[10px] text-slate-400 italic font-semibold">"Thank you for choosing RR Medical Agency."</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { setInvoiceOpen(false); setSelectedInvoice(null); }}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-bold text-slate-500 hover:bg-slate-50 text-xs transition-all"
                >
                  Close
                </button>
                <button
                  onClick={() => handleDownloadPDF(selectedInvoice.order.order_id)}
                  className="rounded-lg bg-brand-accent hover:bg-brand-accent/90 text-white font-bold px-4 py-2 flex items-center gap-1.5 text-xs shadow-sm transition-all"
                >
                  <Download className="h-4 w-4" /> Download PDF
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ReportsPage;
