import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext.jsx';
import { 
  Boxes, ClipboardList, TrendingUp, AlertTriangle, 
  Users, ShoppingBag, ShieldCheck, ChevronRight, MessageSquare,
  CreditCard, FileText, CheckCircle2, Clock, Ban, DollarSign, Calendar, Landmark
} from 'lucide-react';
import supportService from '../../services/supportService.js';
import paymentService from '../../services/paymentService.js';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar
} from 'recharts';
import Card from '../../components/ui/Card.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import inventoryService from '../../services/inventoryService.js';
import orderService from '../../services/orderService.js';
import customerService from '../../services/customerService.js';
import medicineService from '../../services/medicineService.js';
import reportService from '../../services/api.js'; // fallback base for custom reports
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import useAuth from '../../hooks/useAuth.js';

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme } = useTheme();

  // Accounts Manager Dashboard States
  const [acctsStats, setAcctsStats] = useState({
    todayPaid: 0,
    pendingVerifications: 0,
    partiallyPaid: 0,
    outstandingAmount: 0,
    overdueCount: 0,
    paymentTickets: 0
  });
  const [acctsDailyTrend, setAcctsDailyTrend] = useState([]);
  const [acctsMonthlyTrend, setAcctsMonthlyTrend] = useState([]);
  const [acctsStatusDist, setAcctsStatusDist] = useState([]);
  const [latestPayments, setLatestPayments] = useState([]);
  const [pendingVerifications, setPendingVerifications] = useState([]);
  const [recentInvoices, setRecentInvoices] = useState([]);
  const [billingQueries, setBillingQueries] = useState([]);
  const [failedPaymentsCount, setFailedPaymentsCount] = useState(0);
  const [stats, setStats] = useState({
    totalMedicines: 0,
    pendingOrders: 0,
    lowStock: 0,
    expiringSoon: 0,
    todaySales: 0,
    totalCustomers: 0
  });

  const [recentOrders, setRecentOrders] = useState([]);
  const [expiryList, setExpiryList] = useState([]);
  const [lowStockList, setLowStockList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [supportStats, setSupportStats] = useState({
    openTickets: 0,
    inProgress: 0,
    waitingForCustomer: 0,
    resolvedToday: 0,
    resolvedTotal: 0,
    closedTickets: 0,
    urgentTickets: 0,
    todayNewTickets: 0,
    recentConversations: []
  });

  const [analytics, setAnalytics] = useState(null);

  // Dynamic Chart States
  const [salesTrendData, setSalesTrendData] = useState([]);
  const [orderStatusData, setOrderStatusData] = useState([]);
  const [topSellingData, setTopSellingData] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        
        if (user?.role === 'ACCOUNTS_MANAGER') {
          const payReport = await paymentService.getReports();
          const pendingList = await paymentService.getPendingVerifications();
          const invoicesList = await paymentService.getInvoices();
          const ticketsList = await supportService.getTickets();
          
          const billingTickets = ticketsList.filter(t => 
            ['Payment Failed', 'Payment Pending', 'Invoice Issue', 'Refund', 'Credit Note', 'Billing Query', 'Payment', 'Account Issue'].includes(t.category)
          );

          const statusCounts = {
            Pending: invoicesList.filter(i => i.status === 'Pending').length,
            'Verification Pending': invoicesList.filter(i => i.status === 'Verification Pending').length,
            Paid: invoicesList.filter(i => i.status === 'Paid').length,
            'Partially Paid': invoicesList.filter(i => i.status === 'Partially Paid').length,
            Rejected: invoicesList.filter(i => i.status === 'Rejected').length,
            Overdue: invoicesList.filter(i => i.status === 'Overdue').length,
            Cancelled: invoicesList.filter(i => i.status === 'Cancelled').length
          };
          
          const statusDist = [
            { name: 'Pending', value: statusCounts.Pending, color: '#F59E0B' },
            { name: 'Verification Pending', value: statusCounts['Verification Pending'], color: '#EA580C' },
            { name: 'Paid', value: statusCounts.Paid, color: '#10B981' },
            { name: 'Partially Paid', value: statusCounts['Partially Paid'], color: '#6366F1' },
            { name: 'Rejected', value: statusCounts.Rejected, color: '#EF4444' },
            { name: 'Overdue', value: statusCounts.Overdue, color: '#DC2626' },
            { name: 'Cancelled', value: statusCounts.Cancelled, color: '#64748B' }
          ];

          setAcctsStats({
            todayPaid: payReport.summary?.todayCollection || 0,
            pendingVerifications: pendingList.length,
            partiallyPaid: payReport.summary?.partiallyPaidCount || 0,
            outstandingAmount: payReport.summary?.outstandingAmount || 0,
            overdueCount: payReport.summary?.overdueCount || 0,
            paymentTickets: billingTickets.length
          });

          const dailyTrend = (payReport.dailyReport || []).slice(0, 15).reverse().map(d => ({
            name: new Date(d.date).toLocaleDateString([], { month: 'short', day: 'numeric' }),
            Amount: parseFloat(d.amount)
          }));
          setAcctsDailyTrend(dailyTrend);

          const monthlyTrend = (payReport.monthlyReport || []).slice(0, 12).reverse().map(m => ({
            name: m.month,
            Amount: parseFloat(m.amount)
          }));
          setAcctsMonthlyTrend(monthlyTrend);
          setAcctsStatusDist(statusDist);

          const processedInvs = invoicesList.filter(i => parseFloat(i.paid_amount) > 0);
          setLatestPayments(processedInvs.slice(0, 5));
          setPendingVerifications(pendingList.slice(0, 5));
          setRecentInvoices(invoicesList.slice(0, 5));
          setBillingQueries(billingTickets.slice(0, 5));

          const rejectedPayments = invoicesList.filter(i => i.status === 'Rejected').length;
          setFailedPaymentsCount(rejectedPayments);
          
          setIsLoading(false);
          return;
        }

        // Fetch low stock list
        const lowStock = await inventoryService.getLowStock();
        setLowStockList(lowStock.slice(0, 5));

        const analyticsRes = await reportService.get('/reports/dashboard-analytics');
        setAnalytics(analyticsRes.data);

        // Fetch expiry alerts
        const expiryAlerts = await inventoryService.getExpiryAlerts();
        const dyingBatches = [
          ...expiryAlerts.expired, 
          ...expiryAlerts.within30Days, 
          ...expiryAlerts.within60Days
        ];
        setExpiryList(dyingBatches.slice(0, 5));

        // Fetch pending orders (queues)
        const queues = await orderService.getQueues('priority');
        setRecentOrders(queues.orders.slice(0, 5));

        // Fetch active B2B customers
        const customers = await customerService.getAll();

        // Fetch medicines to get actual count
        const medicines = await medicineService.getAll();

        // Fetch all delivered orders for sales statistics
        const salesReportAll = await reportService.get('/reports/sales');
        const allDeliveredOrders = salesReportAll.data?.orders || [];

        // Calculate today's sales (compare date string format YYYY-MM-DD)
        const todayStr = new Date().toISOString().split('T')[0];
        const todaySales = allDeliveredOrders
          .filter(o => o.order_date.startsWith(todayStr))
          .reduce((sum, o) => sum + parseFloat(o.total_amount), 0);

        setStats({
          totalMedicines: medicines.length,
          pendingOrders: queues.size,
          lowStock: lowStock.length,
          expiringSoon: dyingBatches.length,
          todaySales: parseFloat(todaySales.toFixed(2)),
          totalCustomers: customers.length
        });

        // Fetch support stats
        const supStats = await supportService.getSupportStats();
        setSupportStats(supStats);

        // 1. Calculate Monthly Sales Trend dynamically
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const monthlySales = {};
        months.forEach(m => { monthlySales[m] = 0; });
        allDeliveredOrders.forEach(o => {
          const date = new Date(o.order_date);
          const monthName = months[date.getMonth()];
          monthlySales[monthName] += parseFloat(o.total_amount);
        });
        const trend = months.map(m => ({
          name: m,
          Sales: monthlySales[m]
        }));
        setSalesTrendData(trend);

        const statusDist = [
          { name: 'New', value: newCount, color: '#008DDA' },
          { name: 'Accepted', value: acceptedCount, color: '#6366F1' },
          { name: 'Processing', value: processingCount, color: '#F59E0B' },
          { name: 'Packed', value: packedCount, color: '#A855F7' },
          { name: 'Dispatched', value: dispatchedCount, color: '#06B6D4' },
          { name: 'Delivered', value: deliveredCount, color: '#10B981' }
        ];
        setOrderStatusData(statusDist);

        // 3. Fetch and calculate Top Selling Medicines dynamically
        const topMedsRes = await reportService.get('/reports/top-medicines');
        const topMeds = topMedsRes.data || [];
        const topSelling = topMeds.slice(0, 5).map(m => ({
          name: m.medicine_name,
          Sales: parseFloat(m.total_revenue || 0)
        }));
        setTopSellingData(topSelling);

      } catch (e) {
        console.error("Dashboard failed to retrieve live metrics", e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (user?.role === 'ACCOUNTS_MANAGER') {
    return (
      <div className="space-y-8 animate-slideup text-slate-800 dark:text-slate-200">
        {/* Title */}
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Landmark className="h-6 w-6 text-brand-blue" />
            Billing & Collections Command Center
          </h1>
          <p className="text-xs text-slate-500">Overview of invoices clearance, B2B outstanding balances, and receipt verification queues.</p>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          {[
            { name: 'Total Payments Today', val: formatCurrency(acctsStats.todayPaid), icon: DollarSign, color: 'text-emerald-600 bg-emerald-105', link: '/admin/payments' },
            { name: 'Pending Payments', val: `${acctsStats.pendingVerifications} Claims`, icon: Clock, color: 'text-orange-600 bg-orange-105', link: '/admin/payments?tab=pending_verifications' },
            { name: 'Partially Paid Orders', val: `${acctsStats.partiallyPaid} Invs`, icon: CreditCard, color: 'text-indigo-650 bg-indigo-105', link: '/admin/payments' },
            { name: 'Outstanding Amount', val: formatCurrency(acctsStats.outstandingAmount), icon: TrendingUp, color: 'text-rose-650 bg-rose-105', link: '/admin/payments' },
            { name: 'Overdue Invoices', val: `${acctsStats.overdueCount} Invs`, icon: AlertTriangle, color: 'text-red-655 bg-red-105', link: '/admin/payments' },
            { name: 'Payment Support Tickets', val: `${acctsStats.paymentTickets} Open`, icon: MessageSquare, color: 'text-blue-600 bg-blue-105', link: '/admin/support' }
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <Card 
                key={idx} 
                onClick={() => navigate(card.link)}
                className="flex flex-col justify-between p-4 bg-white border border-slate-100 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${card.color}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                </div>
                <div className="mt-4">
                  <p className="text-lg font-bold text-slate-800 dark:text-slate-100 truncate">{card.val}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{card.name}</p>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Charts & Distribution Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Daily Collections Chart */}
          <Card className="lg:col-span-2 space-y-4 bg-white border border-slate-200 p-5">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Daily collections statement</h3>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Latest 15 days</span>
            </div>
            <div className="h-72 w-full text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={acctsDailyTrend}>
                  <CartesianGrid stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                  <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Bar dataKey="Amount" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Payment Status Distribution Chart */}
          <Card className="space-y-4 bg-white border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 border-b border-slate-100 pb-3">Payment status Distribution</h3>
            <div className="h-64 w-full flex items-center justify-center text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={acctsStatusDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {acctsStatusDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend layout="horizontal" align="center" verticalAlign="bottom" iconSize={8} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Monthly Revenue Trend */}
        <Card className="bg-white border border-slate-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 border-b border-slate-100 pb-3">Monthly Collections Statement</h3>
          <div className="h-64 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={acctsMonthlyTrend}>
                <CartesianGrid stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Line type="monotone" dataKey="Amount" stroke="#4F46E5" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Detailed Grid: Latest Payments, Pending Claims, Recent Invoices, Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Latest Payments */}
          <Card className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Latest settled Payments</h3>
              <Link to="/admin/payments" className="text-[10px] font-bold text-brand-blue hover:underline">View All</Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {latestPayments.length === 0 ? (
                <p className="text-center text-slate-400 py-10">No payments logged yet.</p>
              ) : (
                latestPayments.map(p => (
                  <div key={p.invoice_id} className="py-2.5 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{p.business_name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{p.invoice_number}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-emerald-600 block">+{formatCurrency(parseFloat(p.paid_amount))}</span>
                      <span className="text-[9px] text-slate-400 font-semibold">{formatDate(p.updated_at)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Pending Verification Claims */}
          <Card className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Pending audits</h3>
              <Link to="/admin/payments?tab=pending_verifications" className="text-[10px] font-bold text-brand-blue hover:underline">Verify Inbox</Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {pendingVerifications.length === 0 ? (
                <p className="text-center text-slate-450 py-10">All verifications are up to date! 🌿</p>
              ) : (
                pendingVerifications.map(v => (
                  <div key={v.payment_id} className="py-2.5 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{v.business_name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">UTR: {v.transaction_reference}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-850 block">{formatCurrency(parseFloat(v.amount))}</span>
                      <button 
                        onClick={() => navigate('/admin/payments?tab=pending_verifications')}
                        className="px-2 py-0.5 bg-brand-blue text-white rounded text-[10px] font-bold mt-0.5 shadow-sm"
                      >
                        Audit
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Recent Support Tickets & Alerts */}
          <Card className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Recent Customer Billing Queries</h3>
              <Link to="/admin/support" className="text-[10px] font-bold text-brand-blue hover:underline">Support Helpdesk</Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {billingQueries.length === 0 ? (
                <p className="text-center text-slate-400 py-10">No billing support queries logged.</p>
              ) : (
                billingQueries.map(q => (
                  <div key={q.ticket_id} className="py-2.5 flex flex-col gap-1">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate max-w-[120px]">{q.business_name}</span>
                      <span className="text-[9px] font-mono text-slate-455">{q.ticket_number}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-medium truncate">{q.subject}</p>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-[9px] text-slate-400 font-bold">{q.priority}</span>
                      <StatusBadge status={q.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Operational Alerts Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 dark:bg-slate-900 border border-slate-200 p-5 rounded-2xl">
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Accounting Pending Alerts</h3>
            <div className="space-y-2">
              {acctsStats.pendingVerifications > 0 && (
                <div className="bg-orange-50 border border-orange-200 p-3 rounded-xl flex items-center gap-2.5 text-xs text-orange-800">
                  <Clock className="h-4 w-4 text-orange-600 shrink-0" />
                  <span>You have <strong>{acctsStats.pendingVerifications}</strong> pending payment claim approvals awaiting audit in the verification queue.</span>
                </div>
              )}
              {failedPaymentsCount > 0 && (
                <div className="bg-red-50 border border-red-200 p-3 rounded-xl flex items-center gap-2.5 text-xs text-red-800">
                  <Ban className="h-4 w-4 text-red-650 shrink-0" />
                  <span>There are <strong>{failedPaymentsCount}</strong> failed/rejected transaction logs recorded in the ledger history.</span>
                </div>
              )}
              {acctsStats.pendingVerifications === 0 && failedPaymentsCount === 0 && (
                <p className="text-xs text-slate-400 italic">No critical pending action alerts.</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Overdue & Billing Queries Alerts</h3>
            <div className="space-y-2">
              {acctsStats.overdueCount > 0 && (
                <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl flex items-center gap-2.5 text-xs text-rose-800">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>We detected <strong>{acctsStats.overdueCount}</strong> overdue invoices that have passed their 15-day grace period.</span>
                </div>
              )}
              {acctsStats.paymentTickets > 0 && (
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl flex items-center gap-2.5 text-xs text-blue-800">
                  <MessageSquare className="h-4 w-4 text-blue-600 shrink-0" />
                  <span>There are <strong>{acctsStats.paymentTickets}</strong> active customer billing support tickets assigned to you.</span>
                </div>
              )}
              {acctsStats.overdueCount === 0 && acctsStats.paymentTickets === 0 && (
                <p className="text-xs text-slate-400 italic">No late bill alert warnings.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-slideup">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Agency Dashboard Overview</h1>
        <p className="text-xs text-slate-500">Live indicators of medicine stocks, FIFO lines, and route dispatches.</p>
      </div>

      {/* Delegated Admin Banner */}
      {user?.admin_authority === 1 && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-blue-800 animate-slideup shadow-sm">
          <ShieldCheck className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm text-blue-900">Delegated Administrative Access Enabled</p>
            <p className="font-medium">
              You currently have administrative authority granted by SUPER_ADMIN.
            </p>
            <p className="text-[10px] text-blue-500 font-medium">
              Some protected system functions remain unavailable.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { name: 'Pending Orders', val: stats.pendingOrders, icon: ClipboardList, color: 'text-brand-accent bg-brand-accent/10', link: '/admin/orders' },
          { name: 'Low Stock Items', val: stats.lowStock, icon: AlertTriangle, color: 'text-warning bg-warning/10', link: '/admin/inventory' },
          { name: 'Expiring Soon', val: stats.expiringSoon, icon: Boxes, color: 'text-danger bg-danger/10', link: '/admin/inventory' },
          { name: 'Active B2B Clients', val: stats.totalCustomers, icon: Users, color: 'text-emerald-600 bg-emerald-100', link: '/admin/customers' },
          { name: 'Today Sales', val: formatCurrency(stats.todaySales), icon: TrendingUp, color: 'text-indigo-600 bg-indigo-100', link: '/admin/reports' },
          { name: 'Total Products', val: stats.totalMedicines, icon: ShoppingBag, color: 'text-slate-600 bg-slate-100', link: '/admin/medicines' },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <Card 
              key={idx} 
              onClick={() => navigate(card.link)}
              className="flex flex-col justify-between p-4 bg-white border border-slate-100 hover:shadow-md transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${card.color}`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
              </div>
              <div className="mt-4">
                <p className="text-lg font-bold text-slate-800">{card.val}</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{card.name}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* 1. SALES & PROFITABILITY KPI CARDS */}
      {analytics && (
        <div className="space-y-4 mt-6">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-indigo-600" />
            Executive Sales & Profit Analytics
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { name: "Today's Sales", val: formatCurrency(analytics.cards.todaySales), color: 'border-l-4 border-indigo-500', desc: 'Total invoice revenue generated today' },
              { name: "Today's Net Profit", val: formatCurrency(analytics.cards.todayProfit), color: 'border-l-4 border-emerald-500', desc: 'Today gross profit margin generated' },
              { name: "Monthly Sales", val: formatCurrency(analytics.cards.monthlySales), color: 'border-l-4 border-purple-500', desc: 'Total revenue this calendar month' },
              { name: "Monthly Net Profit", val: formatCurrency(analytics.cards.monthlyProfit), color: 'border-l-4 border-cyan-500', desc: 'Monthly gross profit margin generated' },
            ].map((card, idx) => (
              <Card key={idx} className={`p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm ${card.color}`}>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{card.name}</p>
                <p className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-2">{card.val}</p>
                <p className="text-[10px] text-slate-400 mt-1">{card.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* 2. PAYMENT COLLECTIONS & CREDIT RISK ANALYTICS */}
      {analytics && (
        <div className="space-y-4 mt-6">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Landmark className="h-5 w-5 text-indigo-600" />
            B2B Smart Payments & Collections Risk Metrics
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Outstanding Payments</p>
              <p className="text-lg font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(analytics.cards.outstandingPayments)}</p>
              <div className="flex justify-between text-[10px] text-slate-500 mt-2 border-t pt-2">
                <span>Credit Period Limit:</span>
                <span className="font-bold">{formatCurrency(analytics.cards.availableCredit)} available</span>
              </div>
            </Card>

            <Card className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overdue Balance</p>
              <p className="text-lg font-black text-rose-600 mt-1">{formatCurrency(analytics.cards.overdueAmount)}</p>
              <div className="flex justify-between text-[10px] text-slate-500 mt-2 border-t pt-2">
                <span>Due Today:</span>
                <span className="font-bold text-amber-600">{analytics.cards.invoicesDueTodayCount} Invoices</span>
              </div>
            </Card>

            <Card className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Collection Efficiency %</p>
              <p className="text-lg font-black text-indigo-600 mt-1">{analytics.paymentAnalytics.collectionEfficiencyPercentage}%</p>
              <div className="flex justify-between text-[10px] text-slate-500 mt-2 border-t pt-2">
                <span>Avg Collection Days:</span>
                <span className="font-bold">{analytics.paymentAnalytics.averageCollectionPeriodDays} Days</span>
              </div>
            </Card>

            <Card className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Longest Overdue Account</p>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-2 truncate">{analytics.paymentAnalytics.longestOverdueCustomer}</p>
              <div className="flex justify-between text-[10px] text-slate-500 mt-1 border-t pt-1">
                <span>Overdue Invoice:</span>
                <span className="font-semibold text-rose-500">{analytics.paymentAnalytics.longestOverdueInvoice} ({analytics.paymentAnalytics.longestOverdueDays} Days)</span>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 3. WAREHOUSE INVENTORY VALUATION */}
      {analytics && (
        <div className="space-y-4 mt-6">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Boxes className="h-5 w-5 text-indigo-600" />
            Pharmaceutical Stock Valuations (HSN / FIFO ready)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4">
            {[
              { name: 'Stock Purchase Value', val: formatCurrency(analytics.inventoryValuation.purchaseValue), desc: 'Total cost price value of current stock', color: 'text-slate-800' },
              { name: 'Stock Selling Value', val: formatCurrency(analytics.inventoryValuation.sellingValue), desc: 'Total wholesale retail value of stock', color: 'text-brand-blue' },
              { name: 'Expected Gross Margin', val: formatCurrency(analytics.inventoryValuation.expectedProfit), desc: 'Total expected profit of stock', color: 'text-emerald-600' },
              { name: 'Expired Stock Value', val: formatCurrency(analytics.inventoryValuation.expiredStockValue), desc: 'Cost of expired batches (loss)', color: 'text-red-500' },
              { name: 'Near Expiry Stock (30d)', val: formatCurrency(analytics.inventoryValuation.nearExpiryStockValue), desc: 'Valuation of batches expiring in 30 days', color: 'text-amber-500' },
            ].map((v, idx) => (
              <Card key={idx} className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{v.name}</p>
                  <p className={`text-sm font-black ${v.color} mt-2`}>{v.val}</p>
                </div>
                <p className="text-[9px] text-slate-400 mt-2 border-t pt-1">{v.desc}</p>
              </Card>
            ))}

            <Card className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Top Selling Medicine</p>
                <p className="text-xs font-black text-indigo-600 mt-2 truncate">{analytics.cards.topSellingMedicine}</p>
              </div>
              <p className="text-[9px] text-slate-400 mt-2 border-t pt-1">Highest total sales volume</p>
            </Card>

            <Card className="p-4 bg-white border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Top Profitable Medicine</p>
                <p className="text-xs font-black text-emerald-600 mt-2 truncate">{analytics.cards.topProfitableMedicine}</p>
              </div>
              <p className="text-[9px] text-slate-400 mt-2 border-t pt-1">Highest gross margin generated</p>
            </Card>
          </div>
        </div>
      )}

      {/* Recharts Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <Card className="lg:col-span-2 space-y-4 bg-white border border-slate-200">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Monthly Sales Trend</h3>
          <div className="h-72 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesTrendData}>
                <CartesianGrid stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <Tooltip 
                  contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} 
                  itemStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}} 
                  labelStyle={theme === 'dark' ? { color: '#CBD5E1' } : {}}
                />
                <Legend wrapperStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}} />
                <Line type="monotone" dataKey="Sales" stroke="#008DDA" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Status Distribution Pie Chart */}
        <Card className="space-y-4 bg-white border border-slate-200">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Orders status Distribution</h3>
          <div className="h-64 w-full flex items-center justify-center text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={orderStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {orderStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} 
                  itemStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}} 
                  labelStyle={theme === 'dark' ? { color: '#CBD5E1' } : {}}
                />
                <Legend layout="horizontal" align="center" verticalAlign="bottom" wrapperStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Top selling Bar Chart & Alerts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Top selling */}
        <Card className="lg:col-span-2 space-y-4 bg-white border border-slate-200">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Top Selling Medicines</h3>
          <div className="h-72 w-full text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topSellingData}>
                <CartesianGrid stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                <Tooltip 
                  contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} 
                  itemStyle={theme === 'dark' ? { color: '#F8FAFC' } : {}} 
                  labelStyle={theme === 'dark' ? { color: '#CBD5E1' } : {}}
                />
                <Bar dataKey="Sales" fill="#1E3E62" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Expiry alerts widget */}
        <Card className="space-y-4 bg-white border border-slate-200 overflow-hidden flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-800">Critical Expiry Batches</h3>
              <Link to="/admin/inventory" className="text-[10px] font-bold text-brand-accent hover:underline">Manage</Link>
            </div>
            
            <div className="space-y-3">
              {isLoading ? (
                <p className="text-xs text-slate-400 text-center py-6">Loading alerts...</p>
              ) : expiryList.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No expiring batches found.</p>
              ) : (
                expiryList.map((batch) => (
                  <div key={batch.batch_id} className="flex justify-between items-center text-xs border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0">
                    <div>
                      <span className="font-semibold text-slate-800 block">{batch.medicine_name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">Batch: {batch.batch_number} • Qty: {batch.quantity}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${batch.daysLeft <= 0 ? 'bg-danger/10 text-danger' : batch.daysLeft <= 30 ? 'bg-orange-100 text-orange-800' : 'bg-amber-100 text-amber-800'}`}>
                      {batch.daysLeft <= 0 ? 'Expired' : `${batch.daysLeft} Days`}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Orders queue & Low stock grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* FIFO Order queue */}
        <Card className="space-y-4 bg-white border border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-800">Incoming FIFO Order Queue</h3>
            <Link to="/admin/orders" className="text-[10px] font-bold text-brand-accent hover:underline">Go to Queue</Link>
          </div>
          
          <div className="space-y-3">
            {isLoading ? (
              <p className="text-xs text-slate-400 text-center py-6">Loading queue...</p>
            ) : recentOrders.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No new orders in FIFO queue.</p>
            ) : (
              recentOrders.map((order) => (
                <div key={order.order_id} className="flex justify-between items-center text-xs border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0">
                  <div>
                    <span className="font-bold text-slate-800 block">Order #{order.order_id} • {order.business_name}</span>
                    <span className="text-[10px] text-slate-400 font-semibold">{formatDate(order.order_date)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={order.status} />
                    <span className="font-bold text-slate-700">{formatCurrency(order.total_amount)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Low Stock checklist */}
        <Card className="space-y-4 bg-white border border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-800">Low Stock Inventory Alerts</h3>
            <Link to="/admin/inventory" className="text-[10px] font-bold text-brand-accent hover:underline">Reorder</Link>
          </div>

          <div className="space-y-3">
            {isLoading ? (
              <p className="text-xs text-slate-400 text-center py-6">Loading alerts...</p>
            ) : lowStockList.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">All stock levels are safe.</p>
            ) : (
              lowStockList.map((med) => (
                <div key={med.medicine_id} className="flex justify-between items-center text-xs border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0">
                  <div>
                    <span className="font-semibold text-slate-800 block">{med.medicine_name}</span>
                    <span className="text-[10px] text-slate-400">{med.brand_name} • Min level: {med.minimum_stock_level}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-danger block">{med.total_stock} Packs</span>
                    <span className="text-[9px] uppercase font-bold text-warning">Low Stock</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Business Owner Graphs Panel */}
      {analytics && (
        <div className="space-y-6 mt-6">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-indigo-600" />
            Executive Financial & Performance Charts
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales vs Profit Comparison Chart (Monthly) */}
            <Card className="space-y-4 bg-white border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Monthly Sales vs Profit Comparison</h3>
              <div className="h-72 w-full text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} />
                    <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <Tooltip contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} />
                    <Legend />
                    <Line type="monotone" dataKey="Sales" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Monthly Revenue" />
                    <Line type="monotone" dataKey="Profit" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Monthly Profit" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Daily Sales & Profit Chart */}
            <Card className="space-y-4 bg-white border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Daily Sales & Profit Trend (Last 15 Days)</h3>
              <div className="h-72 w-full text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.dailyTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} />
                    <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <Tooltip contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} />
                    <Legend />
                    <Line type="monotone" dataKey="Sales" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} name="Daily Revenue" />
                    <Line type="monotone" dataKey="Profit" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} name="Daily Profit" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Customers Chart */}
            <Card className="space-y-4 bg-white border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Top 5 B2B Customer Stores (By Revenue)</h3>
              <div className="h-72 w-full text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.topCustomers}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} />
                    <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <Tooltip contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} />
                    <Legend />
                    <Bar dataKey="Sales" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Total Purchases" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Top Selling & Profitable Medicines */}
            <Card className="space-y-4 bg-white border border-slate-200 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">Top Selling vs Profitable Medicines Comparison</h3>
              <div className="h-72 w-full text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.topSellingMedicines}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#334155' : '#E2E8F0'} />
                    <XAxis dataKey="name" stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <YAxis stroke={theme === 'dark' ? '#CBD5E1' : '#94A3B8'} />
                    <Tooltip contentStyle={theme === 'dark' ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC' } : {}} />
                    <Legend />
                    <Bar dataKey="Sales" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Revenue" />
                    <Bar dataKey="Profit" fill="#10b981" radius={[4, 4, 0, 0]} name="Gross Profit" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Support Center Helpdesk Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        
        {/* Support Stats metrics */}
        <Card className="bg-white border border-slate-200 p-5 space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <MessageSquare className="h-4.5 w-4.5 text-brand-blue" />
              Support Helpdesk
            </h3>
            <Link to="/admin/support" className="text-[10px] font-bold text-brand-accent hover:underline">Go to Helpdesk</Link>
          </div>
          
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-xl p-3">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Urgent Inbox</span>
              <span className="text-xl font-bold text-red-600 mt-1 block">{supportStats.urgentTickets}</span>
            </div>
            <div className="bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-200 dark:border-indigo-900/30 rounded-xl p-3">
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Today's New</span>
              <span className="text-xl font-bold text-indigo-600 mt-1 block">{supportStats.todayNewTickets}</span>
            </div>
          </div>
          
          <div className="space-y-2.5 text-xs font-semibold text-slate-650 pt-1.5">
            <div className="flex justify-between">
              <span>Open Tickets</span>
              <span className="text-slate-800 dark:text-slate-250 font-bold">{supportStats.openTickets}</span>
            </div>
            <div className="flex justify-between">
              <span>In Progress</span>
              <span className="text-slate-800 dark:text-slate-250 font-bold">{supportStats.inProgress}</span>
            </div>
            <div className="flex justify-between">
              <span>Waiting for Client</span>
              <span className="text-slate-800 dark:text-slate-250 font-bold">{supportStats.waitingForCustomer}</span>
            </div>
            <div className="flex justify-between">
              <span>Resolved Today</span>
              <span className="text-slate-850 dark:text-slate-200 font-bold">{supportStats.resolvedToday}</span>
            </div>
          </div>
        </Card>

        {/* Recent Conversations */}
        <Card className="bg-white border border-slate-200 p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-800">Recent active conversations</h3>
            <span className="text-[10px] font-bold text-slate-450 uppercase tracking-widest">Realtime Updates</span>
          </div>

          <div className="divide-y divide-slate-100 space-y-1">
            {supportStats.recentConversations && supportStats.recentConversations.length > 0 ? (
              supportStats.recentConversations.slice(0, 4).map((conv, idx) => (
                <div 
                  key={idx} 
                  onClick={() => navigate(`/admin/support?id=${conv.ticket_number}`)}
                  className="py-2.5 flex items-start justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl px-2 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-slate-850 dark:text-slate-100">{conv.business_name}</span>
                      <span className="text-[9px] font-mono text-slate-400">{conv.ticket_number}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">{conv.last_message_text || conv.subject}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="text-[9px] text-slate-400 font-bold">
                      {new Date(conv.last_message_time || conv.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <StatusBadge status={conv.status} />
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-xs text-slate-400 py-10">No recent conversations.</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
