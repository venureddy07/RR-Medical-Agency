import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext.jsx';
import { 
  Boxes, ClipboardList, TrendingUp, AlertTriangle, 
  Users, ShoppingBag, ShieldCheck, ChevronRight 
} from 'lucide-react';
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

  // Dynamic Chart States
  const [salesTrendData, setSalesTrendData] = useState([]);
  const [orderStatusData, setOrderStatusData] = useState([]);
  const [topSellingData, setTopSellingData] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        
        // Fetch low stock list
        const lowStock = await inventoryService.getLowStock();
        setLowStockList(lowStock.slice(0, 5));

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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6 sm:grid-cols-3">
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
    </div>
  );
};

export default AdminDashboard;
