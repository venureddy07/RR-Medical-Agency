import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Home, 
  User, 
  Calendar, 
  Clock, 
  CloudSun, 
  ClipboardList, 
  AlertTriangle, 
  Boxes, 
  TrendingUp, 
  Users, 
  Truck, 
  CreditCard, 
  MessageSquare, 
  ShieldCheck, 
  ArrowRight,
  Activity,
  Plus,
  RefreshCw,
  FileText,
  UserCheck
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import Card from '../../components/ui/Card.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import useAuth from '../../hooks/useAuth.js';
import useToast from '../../hooks/useToast.js';
import inventoryService from '../../services/inventoryService.js';
import orderService from '../../services/orderService.js';
import customerService from '../../services/customerService.js';
import medicineService from '../../services/medicineService.js';
import staffService from '../../services/staffService.js';
import paymentService from '../../services/paymentService.js';
import supportService from '../../services/supportService.js';
import api from '../../services/api.js';

export const AdminHome = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Dynamic stats states
  const [ordersCount, setOrdersCount] = useState({ pending: 0, processing: 0, completed: 0 });
  const [inventoryStats, setInventoryStats] = useState({ lowStock: 0, expiring: 0 });
  const [activeStaff, setActiveStaff] = useState([]);
  const [paymentsReport, setPaymentsReport] = useState({ 
    totalOutstanding: 0, 
    totalPaid: 0, 
    recentInvoices: [],
    todayCollections: 0,
    partiallyPaid: 0,
    overdueAmount: 0,
    overdueCount: 0
  });
  const [supportStats, setSupportStats] = useState({ open: 0, urgent: 0, recentTickets: [] });
  const [activityLogs, setActivityLogs] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState(0);

  // Low stock list
  const [lowStockMeds, setLowStockMeds] = useState([]);
  const [expiringMeds, setExpiringMeds] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);

  // Clock tick
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadHomeDashboardData = async () => {
    try {
      setIsLoading(true);

      // 1. Fetch Orders
      const queues = await orderService.getQueues('priority');
      const allOrders = queues.orders || [];
      const pending = allOrders.filter(o => o.status === 'NEW').length;
      const processing = allOrders.filter(o => ['ACCEPTED', 'PROCESSING', 'PACKED'].includes(o.status)).length;
      const completed = allOrders.filter(o => o.status === 'DELIVERED').length;
      setOrdersCount({ pending, processing, completed });
      setRecentOrders(allOrders.slice(0, 5));

      // 2. Fetch Inventory details
      const lowStock = await inventoryService.getLowStock();
      setLowStockMeds(lowStock.slice(0, 5));
      
      const expiryAlerts = await inventoryService.getExpiryAlerts();
      const dyingBatches = [
        ...expiryAlerts.expired, 
        ...expiryAlerts.within30Days, 
        ...expiryAlerts.within60Days
      ];
      setExpiringMeds(dyingBatches.slice(0, 5));
      setInventoryStats({ lowStock: lowStock.length, expiring: dyingBatches.length });

      // 3. Fetch Staff list (visible for Super Admin)
      if (user?.role === 'SUPER_ADMIN') {
        const staffList = await staffService.getAllStaff();
        setActiveStaff(staffList.slice(0, 5));
      }

      // 4. Fetch Payments details
      try {
        const payReport = await paymentService.getReports();
        setPaymentsReport({
          totalOutstanding: payReport.summary?.outstandingAmount || 0,
          totalPaid: payReport.summary?.totalCollections || 0,
          recentInvoices: (payReport.dailyReport || payReport.inflowTrend || []).slice(0, 5),
          todayCollections: payReport.summary?.todayCollection || 0,
          partiallyPaid: payReport.summary?.partiallyPaidCount || 0,
          overdueAmount: payReport.summary?.overdueAmount || 0,
          overdueCount: payReport.summary?.overdueCount || 0
        });
      } catch (e) {
        console.error("Failed to load payment reports", e);
      }

      // Fetch pending verifications count for Accounts
      try {
        if (['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER'].includes(user?.role)) {
          const pendingList = await paymentService.getPendingVerifications();
          setPendingPayments(pendingList);
          setPendingVerificationsCount(pendingList.length);
        }
      } catch (e) {
        console.error("Failed to load pending verifications list", e);
      }

      // 5. Fetch Support tickets
      try {
        const supStats = await supportService.getSupportStats();
        const ticketsList = await supportService.getTickets();
        setSupportStats({
          open: supStats.openTickets || 0,
          urgent: supStats.urgentTickets || 0,
          recentTickets: ticketsList.slice(0, 5)
        });
      } catch (e) {
        console.error("Failed to load support stats", e);
      }

      // 6. Fetch Activity logs
      try {
        if (user?.role === 'SUPER_ADMIN' || user?.admin_authority === 1) {
          const logsResult = await api.get('/activity-logs');
          setActivityLogs((logsResult.data || []).slice(0, 6));
        }
      } catch (e) {
        console.error("Failed to load activity logs", e);
      }

      // 7. Fetch Deliveries (visible for Delivery Manager/Admin)
      try {
        const delivList = await api.get('/deliveries');
        setDeliveries((delivList.data || []).slice(0, 5));
      } catch (e) {
        console.error("Failed to load deliveries", e);
      }

      // 8. Monthly sales chart mock/derived data
      const salesReportAll = await api.get('/reports/sales');
      const allDeliveredOrders = salesReportAll.data?.orders || [];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthlySales = {};
      months.forEach(m => monthlySales[m] = 0);
      
      allDeliveredOrders.forEach(o => {
        const date = new Date(o.order_date);
        const mName = months[date.getMonth()];
        monthlySales[mName] += parseFloat(o.total_amount);
      });

      const chartFormatted = months.map(m => ({
        name: m,
        Revenue: parseFloat(monthlySales[m].toFixed(2))
      }));
      setChartData(chartFormatted);

    } catch (error) {
      addToast('Failed to load portal landing page metrics', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadHomeDashboardData();
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getGreeting = () => {
    const hrs = new Date().getHours();
    if (hrs < 12) return 'Good Morning';
    if (hrs < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <div className="space-y-6 animate-slideup text-slate-800 dark:text-slate-100 pb-16 md:pb-6">
      
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-brand-blue to-indigo-700 rounded-3xl p-6 md:p-8 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute left-1/3 bottom-0 h-24 w-24 rounded-full bg-white/5 blur-xl" />

        <div className="space-y-2 relative z-10">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-200">Agency Administration Portal</p>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            {getGreeting()}, <span className="text-brand-accent">{user?.staff_name || 'Administrator'}</span>
          </h1>
          <p className="text-xs text-blue-100 font-medium">
            Authorized Role: <span className="underline font-bold capitalize">{user?.role?.toLowerCase()?.replace('_', ' ')}</span> • Active Session Secure.
          </p>
        </div>

        {/* Live Weather Widget */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 flex items-center gap-4 text-xs font-semibold border border-white/15 relative z-10 shrink-0">
          <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-brand-accent shrink-0">
            <CloudSun className="h-6 w-6" />
          </div>
          <div>
            <p className="text-white font-bold text-sm">New Delhi, DL</p>
            <p className="text-blue-100 flex items-center gap-1.5 mt-0.5 font-medium">
              <Calendar className="h-3 w-3" /> {currentTime.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
              <Clock className="h-3 w-3 ml-1" /> {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Statistics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{ordersCount.pending}</p>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending Orders</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{inventoryStats.lowStock}</p>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Low Stock Medicines</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Boxes className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{inventoryStats.expiring}</p>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Expiring Batches</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{formatCurrency(paymentsReport.totalPaid)}</p>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total collections</p>
          </div>
        </Card>
      </div>

      {/* Quick Actions Row */}
      <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Quick Operations Shortcuts</h3>
        <div className="flex gap-3 flex-wrap">
          {['SUPER_ADMIN', 'ADMIN'].includes(user?.role) && (
            <>
              <button onClick={() => navigate('/admin/medicines/add')} className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-xs font-bold rounded-xl transition-colors">
                <Plus className="h-4 w-4" /> Add New Medicine
              </button>
              <button onClick={() => navigate('/admin/payments')} className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl transition-colors">
                <CreditCard className="h-4 w-4" /> Record Collection
              </button>
            </>
          )}
          {['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER'].includes(user?.role) && (
            <button onClick={() => navigate('/admin/orders')} className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-xs font-bold rounded-xl transition-colors">
              <ClipboardList className="h-4 w-4" /> Manage FIFO Queue
            </button>
          )}
          {['SUPER_ADMIN', 'ADMIN', 'DELIVERY_MANAGER'].includes(user?.role) && (
            <button onClick={() => navigate('/admin/deliveries/routes')} className="flex items-center gap-1.5 px-4 py-2.5 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 text-xs font-bold rounded-xl transition-colors">
              <Truck className="h-4 w-4" /> Run Route Solver
            </button>
          )}
          <button onClick={() => navigate('/admin/support')} className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-xl transition-colors">
            <MessageSquare className="h-4 w-4" /> Support Helpdesk
          </button>
          <button onClick={loadHomeDashboardData} className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-600 dark:text-slate-450 text-xs font-bold rounded-xl transition-colors">
            <RefreshCw className="h-4 w-4" /> Refresh Data
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* ROLE-SPECIFIC COMPARTMENTS                                */}
      {/* ========================================================= */}

      {/* 1. SUPER ADMIN WORKSPACE */}
      {user?.role === 'SUPER_ADMIN' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue and Sales trends */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Monthly Sales Revenue Trend</h3>
                <span className="text-[10px] font-bold text-emerald-600 uppercase">Realtime Collections</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Bar dataKey="Revenue" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Staff directory summary */}
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Administrative Staff Overview</h3>
                <Link to="/admin/staff" className="text-[10px] font-bold text-brand-accent hover:underline">Manage staff</Link>
              </div>
              <div className="divide-y divide-slate-100 space-y-2">
                {activeStaff.map(s => (
                  <div key={s.staff_id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold">
                        {s.staff_name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">{s.staff_name}</p>
                        <p className="text-[10px] text-slate-450 uppercase">{s.staff_role.replace('_', ' ')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Active</span>
                      {s.admin_authority === 1 && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">Authority</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Activity Logs Timeline */}
          <div className="lg:col-span-1">
            <Card className="bg-white border border-slate-200 p-5 space-y-4 h-full">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">System Activity Logs</h3>
                <Link to="/admin/activity-logs" className="text-[10px] font-bold text-brand-accent hover:underline">View All</Link>
              </div>
              
              <div className="relative pl-4 border-l border-slate-200 dark:border-slate-700 space-y-5.5">
                {activityLogs.map((log) => (
                  <div key={log.log_id} className="relative text-xs">
                    <div className="absolute -left-[20px] top-1 h-2 w-2 rounded-full bg-blue-600 ring-4 ring-white dark:ring-slate-855" />
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                      {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(log.created_at).toLocaleDateString()}
                    </p>
                    <p className="font-bold text-slate-850 dark:text-slate-200 mt-0.5 leading-tight">{log.action}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{log.description}</p>
                    <p className="text-[9px] text-slate-400 italic">By {log.user_name} ({log.role})</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 2. OPERATIONAL ADMIN WORKSPACE */}
      {user?.role === 'ADMIN' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Operations Overview lists */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Recent Orders queue */}
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Active B2B Orders Queue</h3>
                <Link to="/admin/orders" className="text-[10px] font-bold text-brand-accent hover:underline">Go to queue</Link>
              </div>

              <div className="divide-y divide-slate-100 space-y-2">
                {recentOrders.slice(0, 4).map(o => (
                  <div key={o.order_id} className="py-2.5 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">Order #{o.order_id} • {o.business_name}</p>
                      <p className="text-[10px] text-slate-450">{new Date(o.order_date).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={o.status} />
                      <span className="font-bold text-slate-700 dark:text-slate-300">{formatCurrency(o.total_amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Support Inbox widget */}
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Recent Support Tickets</h3>
                <Link to="/admin/support" className="text-[10px] font-bold text-brand-accent hover:underline">Support desk</Link>
              </div>

              <div className="divide-y divide-slate-100 space-y-2">
                {supportStats.recentTickets.slice(0, 4).map(t => (
                  <div key={t.ticket_id} className="py-2.5 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{t.ticket_number} • {t.business_name}</p>
                      <p className="text-[10px] text-slate-500 font-medium truncate max-w-[200px]">{t.subject}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-orange-50 text-orange-700">{t.priority}</span>
                      <StatusBadge status={t.status} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Operations lists column */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Today's Dispatch Shipments</h3>
                <Link to="/admin/deliveries" className="text-[10px] font-bold text-brand-accent hover:underline">Route list</Link>
              </div>

              <div className="space-y-3.5">
                {deliveries.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No deliveries assigned for today.</p>
                ) : (
                  deliveries.map(d => (
                    <div key={d.delivery_id} className="text-xs border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-800 block">Delivery #{d.delivery_id}</span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[150px]">{d.shipping_address}</span>
                      </div>
                      <StatusBadge status={d.status} />
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 3. INVENTORY MANAGER STAFF WORKSPACE */}
      {user?.role === 'INVENTORY_MANAGER' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slideup">
          {/* Low Stock checklist */}
          <Card className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1">
                <AlertTriangle className="h-4.5 w-4.5 text-rose-500" />
                Low Stock Medicine Alert
              </h3>
              <Link to="/admin/inventory" className="text-[10px] font-bold text-brand-accent hover:underline">Reorder</Link>
            </div>

            <div className="divide-y divide-slate-100 space-y-2">
              {lowStockMeds.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Stock levels are safe.</p>
              ) : (
                lowStockMeds.map(m => (
                  <div key={m.medicine_id} className="py-2.5 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{m.medicine_name}</p>
                      <p className="text-[10px] text-slate-400">{m.brand_name} • Min: {m.minimum_stock_level}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-danger block">{m.total_stock} Packs</span>
                      <span className="text-[9px] font-bold uppercase text-warning">Restock Needed</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Expiry alerts checklist */}
          <Card className="bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1">
                <Boxes className="h-4.5 w-4.5 text-orange-500" />
                Dying Expiry Batches Heap
              </h3>
              <Link to="/admin/inventory/expiry-alerts" className="text-[10px] font-bold text-brand-accent hover:underline">Dispose</Link>
            </div>

            <div className="divide-y divide-slate-100 space-y-2">
              {expiringMeds.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No expiring batches found.</p>
              ) : (
                expiringMeds.map((b, i) => (
                  <div key={i} className="py-2.5 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{b.medicine_name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">Batch: {b.batch_number} • Qty: {b.quantity}</p>
                    </div>
                    <div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${b.daysLeft <= 0 ? 'bg-danger/10 text-danger' : 'bg-amber-100 text-amber-800'}`}>
                        {b.daysLeft <= 0 ? 'Expired' : `${b.daysLeft} Days`}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* 4. ORDER MANAGER STAFF WORKSPACE */}
      {user?.role === 'ORDER_MANAGER' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-slideup">
          {/* Pending FIFO Queue */}
          <div className="lg:col-span-2">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Pending Orders (FIFO Queue)</h3>
                <Link to="/admin/orders" className="text-[10px] font-bold text-brand-accent hover:underline">All queues</Link>
              </div>

              <div className="divide-y divide-slate-100 space-y-2">
                {recentOrders.filter(o => o.status === 'NEW').length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-10">No pending orders in queue.</p>
                ) : (
                  recentOrders.filter(o => o.status === 'NEW').map(o => (
                    <div key={o.order_id} className="py-2.5 flex justify-between items-center text-xs">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">Order #{o.order_id} • {o.business_name}</p>
                        <p className="text-[10px] text-slate-400">{new Date(o.order_date).toLocaleDateString()}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-slate-700">{formatCurrency(o.total_amount)}</span>
                        <button
                          onClick={() => navigate(`/admin/orders/${o.order_id}`)}
                          className="px-3 py-1.5 bg-brand-blue text-white rounded-lg font-bold text-xs"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Processing orders */}
          <div className="lg:col-span-1">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Processing Shipments</h3>
                <span className="text-[10px] text-slate-450 uppercase font-bold">In Progress</span>
              </div>

              <div className="space-y-3">
                {recentOrders.filter(o => ['ACCEPTED', 'PROCESSING', 'PACKED'].includes(o.status)).length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No orders currently processing.</p>
                ) : (
                  recentOrders.filter(o => ['ACCEPTED', 'PROCESSING', 'PACKED'].includes(o.status)).slice(0, 4).map(o => (
                    <div key={o.order_id} className="text-xs border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-850 block">Order #{o.order_id}</span>
                        <span className="text-[10px] text-slate-400">{o.business_name}</span>
                      </div>
                      <StatusBadge status={o.status} />
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 5. DELIVERY MANAGER STAFF WORKSPACE */}
      {user?.role === 'DELIVERY_MANAGER' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-slideup">
          {/* Today's deliveries */}
          <div className="lg:col-span-2">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Today's Shipment Deliveries</h3>
                <Link to="/admin/deliveries" className="text-[10px] font-bold text-brand-accent hover:underline">All deliveries</Link>
              </div>

              <div className="divide-y divide-slate-100 space-y-2">
                {deliveries.filter(d => d.status !== 'DELIVERED').length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-10">No pending dispatches assigned for today.</p>
                ) : (
                  deliveries.filter(d => d.status !== 'DELIVERED').map(d => (
                    <div key={d.delivery_id} className="py-2.5 flex justify-between items-center text-xs">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">Delivery #{d.delivery_id}</p>
                        <p className="text-[10px] text-slate-450 truncate max-w-[250px]">{d.shipping_address}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={d.status} />
                        <button
                          onClick={() => navigate('/admin/deliveries/routes')}
                          className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg font-bold text-xs"
                        >
                          Solver Map
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Completed deliveries */}
          <div className="lg:col-span-1">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Recently Delivered</h3>
                <span className="text-[10px] text-emerald-600 font-bold uppercase">Delivered</span>
              </div>

              <div className="space-y-3">
                {deliveries.filter(d => d.status === 'DELIVERED').length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No completed deliveries logged.</p>
                ) : (
                  deliveries.filter(d => d.status === 'DELIVERED').map(d => (
                    <div key={d.delivery_id} className="text-xs border-b border-slate-50 pb-2.5 last:border-b-0 last:pb-0 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-850 block">Delivery #{d.delivery_id}</span>
                        <span className="text-[10px] text-slate-400">{d.shipping_address.substring(0, 20)}...</span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">Delivered</span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 6. ACCOUNTS WORKSPACE (Visible for Super Admin and Admin roles) */}
      {['SUPER_ADMIN', 'ADMIN'].includes(user?.role) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 border-t border-slate-200/60 pt-6">
          {/* Outstanding Invoice Ledger */}
          <div className="lg:col-span-2">
            <Card className="bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-800">Billing Accounts & Outstanding Invoices</h3>
                <Link to="/admin/payments" className="text-[10px] font-bold text-brand-accent hover:underline">Billing console</Link>
              </div>

              <div className="divide-y divide-slate-100 space-y-2">
                {paymentsReport.recentInvoices.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-10">No recent invoice logs found.</p>
                ) : (
                  paymentsReport.recentInvoices.map((inv, idx) => (
                    <div key={idx} className="py-2.5 flex justify-between items-center text-xs">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">Invoice {inv.invoice_number || `INV-${idx}`}</p>
                        <p className="text-[10px] text-slate-400">{inv.payment_date ? new Date(inv.payment_date).toLocaleDateString() : 'Pending due date'}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-slate-700">{formatCurrency(inv.amount || inv.total_amount || 0)}</span>
                        <span className="text-[10px] font-semibold bg-slate-50 text-slate-500 border px-2 py-0.5 rounded">Log</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Collections widget */}
          <div className="lg:col-span-1">
            <Card className="bg-white border border-slate-200 p-5 space-y-4 h-full flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">Billing Summary</h3>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Accounting</span>
                </div>
                
                <div className="space-y-4">
                  <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-4 border border-emerald-150 text-center">
                    <span className="text-[10px] text-emerald-600 font-bold block uppercase tracking-wide">Total Collections</span>
                    <span className="text-xl font-bold text-emerald-700 dark:text-emerald-450 block mt-1">{formatCurrency(paymentsReport.totalPaid)}</span>
                  </div>

                  <div className="bg-rose-50 dark:bg-rose-950/20 rounded-xl p-4 border border-rose-150 text-center">
                    <span className="text-[10px] text-rose-600 font-bold block uppercase tracking-wide">Pending Receivables</span>
                    <span className="text-xl font-bold text-rose-700 dark:text-rose-405 block mt-1">{formatCurrency(paymentsReport.totalOutstanding)}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => navigate('/admin/payments')}
                className="w-full py-2.5 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-bold rounded-xl mt-4 shadow"
              >
                Record Invoice Payment
              </button>
            </Card>
          </div>
        </div>
      )}

      {/* 7. ACCOUNTS MANAGER WORKSPACE */}
      {user?.role === 'ACCOUNTS_MANAGER' && (
        <div className="space-y-6">
          {/* Key metrics grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Today's Collections</span>
              <h3 className="text-lg font-bold text-emerald-600">{formatCurrency(paymentsReport.todayCollections)}</h3>
              <p className="text-[10px] text-slate-400 font-medium">Receipts logged today</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pending Verifications</span>
              <h3 className="text-lg font-bold text-orange-600 flex items-center gap-1.5">
                {pendingVerificationsCount} Claims
                {pendingVerificationsCount > 0 && <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping inline-block" />}
              </h3>
              <p className="text-[10px] text-slate-400 font-medium">Awaiting receipt audits</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Outstanding Receivables</span>
              <h3 className="text-lg font-bold text-rose-500">{formatCurrency(paymentsReport.totalOutstanding)}</h3>
              <p className="text-[10px] text-slate-400 font-medium font-semibold">Total unpaid invoices</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Partial Payments</span>
              <h3 className="text-lg font-bold text-indigo-650">{paymentsReport.partiallyPaid} Invoices</h3>
              <p className="text-[10px] text-slate-400 font-medium font-semibold">Partially settled</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Overdue Payments</span>
              <h3 className="text-lg font-bold text-red-655">{formatCurrency(paymentsReport.overdueAmount)}</h3>
              <p className="text-[10px] text-red-500 font-bold">{paymentsReport.overdueCount} Invoices Late</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent payment claims */}
            <div className="lg:col-span-2 space-y-6">
              <Card className="bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">Pending claims in Verification Queue</h3>
                  <Link to="/admin/payments" className="text-[10px] font-bold text-brand-accent hover:underline">Verify Inbox</Link>
                </div>

                <div className="divide-y divide-slate-100 space-y-2">
                  {pendingVerificationsCount === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-xs">No pending verification uploads. Clean queue!</div>
                  ) : (
                    pendingPayments.slice(0, 4).map(p => (
                      <div key={p.payment_id} className="py-2.5 flex justify-between items-center text-xs">
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-100">{p.business_name} • {p.invoice_number}</p>
                          <p className="text-[10px] text-slate-400 font-mono">UTR: {p.transaction_reference}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-700">{formatCurrency(p.amount)}</span>
                          <button
                            onClick={() => navigate('/admin/payments')}
                            className="px-2.5 py-1 bg-brand-blue text-white rounded-lg font-bold text-[10px]"
                          >
                            Verify
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>

            {/* Support Tickets related to payments */}
            <div className="lg:col-span-1">
              <Card className="bg-white border border-slate-200 p-5 space-y-4 h-full">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-slate-800">Billing Inquiries Tickets</h3>
                  <Link to="/admin/support" className="text-[10px] font-bold text-brand-accent hover:underline">All tickets</Link>
                </div>

                <div className="divide-y divide-slate-100 space-y-2">
                  {supportStats.recentTickets.filter(t => ['Payment', 'Account Issue'].includes(t.category)).length === 0 ? (
                    <div className="text-center py-10 text-slate-450 text-xs">No billing support queries logged.</div>
                  ) : (
                    supportStats.recentTickets
                      .filter(t => ['Payment', 'Account Issue'].includes(t.category))
                      .slice(0, 4)
                      .map(t => (
                        <div key={t.ticket_id} className="py-2.5 flex flex-col gap-1 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-slate-850 truncate max-w-[120px]">{t.business_name}</span>
                            <span className="text-[9px] font-mono text-slate-400">{t.ticket_number}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 font-medium truncate">{t.subject}</p>
                          <div className="flex justify-between items-center mt-1">
                            <span className="text-[9px] text-slate-400 font-bold">{t.priority}</span>
                            <StatusBadge status={t.status} />
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminHome;
