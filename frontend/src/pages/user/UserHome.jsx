import React, { useEffect, useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, ShoppingBag, Clock, CheckCircle2, RotateCcw, MessageSquare, AlertCircle, HelpCircle, FileCheck } from 'lucide-react';
import supportService from '../../services/supportService.js';
import SearchBar from '../../components/ui/SearchBar.jsx';
import Card from '../../components/ui/Card.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { CartContext } from '../../context/CartContext.jsx';
import orderService from '../../services/orderService.js';
import medicineService from '../../services/medicineService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';

export const UserHome = () => {
  const navigate = useNavigate();
  const { cartSummary } = useContext(CartContext);
  const [orders, setOrders] = useState([]);
  const [recentMeds, setRecentMeds] = useState([]);
  const [stats, setStats] = useState({ active: 0, delivered: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [supportStats, setSupportStats] = useState({ openTickets: 0, waitingForReply: 0, resolvedTickets: 0, unreadCount: 0 });

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        setIsLoading(true);
        // Load orders
        const myOrders = await orderService.getMyOrders();
        setOrders(myOrders);

        // Calculate statistics
        const active = myOrders.filter(o => 
          ['NEW', 'ACCEPTED', 'PROCESSING', 'PACKED', 'DISPATCHED'].includes(o.status)
        ).length;
        const delivered = myOrders.filter(o => o.status === 'DELIVERED').length;
        setStats({ active, delivered });

        // Load some medicines as suggestion catalogue
        const medicines = await medicineService.getAll();
        setRecentMeds(medicines.slice(0, 4));

        // Load support stats
        const supStats = await supportService.getSupportStats();
        setSupportStats(supStats);
      } catch (e) {
        console.error("Failed to load dashboard data", e);
      } finally {
        setIsLoading(false);
      }
    };
    loadHomeData();
  }, []);

  const handleSelectAutocomplete = (medicine) => {
    navigate(`/user/medicines?id=${medicine.medicine_id}`);
  };

  const handleQuickReorder = async (orderId) => {
    navigate(`/user/reorder?orderId=${orderId}`);
  };

  return (
    <div className="space-y-8 animate-slideup">
      {/* Search Header banner */}
      <div className="relative rounded-2xl bg-gradient-to-r from-brand-blue to-brand-navy p-6 md:p-8 text-white shadow-lg overflow-hidden">
        <div className="relative z-10 max-w-xl space-y-4">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Wholesale Medicine Search</h1>
          <p className="text-xs text-slate-300">
            Instantly search our verified batches by name, brand, composition, or manufacturer.
          </p>
          <div className="pt-2">
            <SearchBar onSelectMedicine={handleSelectAutocomplete} placeholder="Search medicines by name, brand, or composition..." />
          </div>
        </div>
        <div className="absolute right-4 bottom-0 opacity-15 hidden md:block">
          <ShoppingBag className="h-44 w-44" />
        </div>
      </div>

      {/* KPI Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:border-slate-200">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-accent/15 text-brand-accent">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{stats.active}</p>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Orders</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:border-slate-200">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/15 text-success">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{stats.delivered}</p>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Orders Delivered</p>
          </div>
        </Card>

        <Card className="flex items-center gap-4 bg-white border border-slate-100 hover:border-slate-200">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-800">{cartSummary.itemCount}</p>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Cart Items</p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Active Orders List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-800">Your Active Orders</h3>
            <Link to="/user/orders" className="text-xs font-semibold text-brand-accent hover:underline">View All</Link>
          </div>

          <div className="space-y-3">
            {isLoading ? (
              <div className="bg-white rounded-xl p-6 border border-slate-100 text-center text-xs text-slate-400">Loading orders...</div>
            ) : orders.filter(o => o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && o.status !== 'REJECTED').length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
                No active orders currently. Placing a new wholesale cart order will list it here.
              </div>
            ) : (
              orders.filter(o => o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && o.status !== 'REJECTED').slice(0, 4).map((order) => (
                <div 
                  key={order.order_id}
                  className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 flex items-center justify-between shadow-sm transition-all"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800">Order #{order.order_id}</p>
                    <p className="text-xs text-slate-400">{formatDate(order.order_date)}</p>
                    <p className="text-xs text-slate-500 font-medium">Total: {formatCurrency(order.total_amount)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <button 
                      onClick={() => navigate(`/user/orders?id=${order.order_id}`)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      Track Order
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Reorder widget */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Quick Reorder</h3>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-sm">
            {isLoading ? (
              <p className="text-xs text-slate-400 text-center py-6">Loading past orders...</p>
            ) : orders.filter(o => o.status === 'DELIVERED').length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No previous orders to replicate.</p>
            ) : (
              orders.filter(o => o.status === 'DELIVERED').slice(0, 3).map((order) => (
                <div key={order.order_id} className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                  <div>
                    <p className="text-xs font-bold text-slate-800">Order #{order.order_id}</p>
                    <p className="text-[10px] text-slate-400">{formatDate(order.order_date)}</p>
                    <p className="text-xs text-brand-accent font-semibold mt-0.5">{formatCurrency(order.total_amount)}</p>
                  </div>
                  <button
                    onClick={() => handleQuickReorder(order.order_id)}
                    className="flex items-center gap-1.5 rounded-lg bg-brand-blue/10 hover:bg-brand-blue text-brand-blue hover:text-white px-3 py-1.5 text-xs font-medium transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" /> Reorder
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Support Center Sidebar Widget */}
          <h3 className="text-lg font-bold text-slate-800 pt-2 flex items-center gap-1.5">
            <MessageSquare className="h-4.5 w-4.5 text-brand-blue" />
            Support Center
            {supportStats.unreadCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white px-1">
                {supportStats.unreadCount}
              </span>
            )}
          </h3>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-sm">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-blue-50/50 dark:bg-blue-900/10 rounded-lg py-2">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Open</span>
                <span className="text-sm font-bold text-blue-700 dark:text-blue-400">{supportStats.openTickets}</span>
              </div>
              <div className="bg-purple-50/50 dark:bg-purple-900/10 rounded-lg py-2">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Waiting</span>
                <span className="text-sm font-bold text-purple-700 dark:text-purple-400">{supportStats.waitingForReply}</span>
              </div>
              <div className="bg-emerald-50/50 dark:bg-emerald-900/10 rounded-lg py-2">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Resolved</span>
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{supportStats.resolvedTickets}</span>
              </div>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={() => navigate('/user/support')}
                className="flex-1 py-2 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-bold rounded-lg shadow-sm text-center"
              >
                Inquiries Inbox
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Featured Catalogue Medicines */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-800">Catalog Recommendations</h3>
          <Link to="/user/medicines" className="text-xs font-semibold text-brand-accent hover:underline">View Entire Catalog</Link>
        </div>
        
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading ? (
            <p className="text-xs text-slate-400 text-center py-6 col-span-4">Loading catalogue...</p>
          ) : (
            recentMeds.map((med) => (
              <Card key={med.medicine_id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="space-y-1.5">
                  <span className="inline-block rounded bg-slate-100 text-[10px] font-semibold text-slate-500 px-2 py-0.5">{med.category}</span>
                  <h4 className="font-bold text-slate-800 text-sm truncate">{med.medicine_name}</h4>
                  <p className="text-xs text-slate-400">{med.brand_name} • {med.manufacturer}</p>
                  <p className="text-xs text-slate-500 font-semibold truncate pt-1">{med.composition}</p>
                </div>
                
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block">Wholesale Rate</span>
                    <span className="text-sm font-bold text-brand-accent">{formatCurrency(med.wholesale_price)}</span>
                  </div>
                  <button
                    onClick={() => navigate(`/user/medicines?id=${med.medicine_id}`)}
                    className="rounded-lg bg-brand-blue hover:bg-brand-navy text-white px-3 py-1.5 text-xs font-medium"
                  >
                    Order Bulk
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default UserHome;
