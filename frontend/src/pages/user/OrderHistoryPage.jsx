import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, RotateCcw, Calendar, FileCheck } from 'lucide-react';
import orderService from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';

export const OrderHistoryPage = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Filters
  const [searchId, setSearchId] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setIsLoading(true);
        const data = await orderService.getMyOrders();
        setOrders(data);
        setFilteredOrders(data);
      } catch (e) {
        console.error("Failed to load order history", e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchHistory();
  }, []);

  // Filter application
  useEffect(() => {
    let result = [...orders];

    if (searchId.trim()) {
      result = result.filter(o => String(o.order_id).includes(searchId.trim()));
    }

    if (statusFilter !== 'ALL') {
      result = result.filter(o => o.status === statusFilter);
    }

    if (dateFilter) {
      result = result.filter(o => o.order_date.startsWith(dateFilter));
    }

    setFilteredOrders(result);
  }, [orders, searchId, statusFilter, dateFilter]);

  return (
    <div className="space-y-6 animate-slideup">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Order Invoice History</h1>
        <p className="text-xs text-slate-500">View HSN receipts and duplicate past wholesale shipments.</p>
      </div>

      {/* Filter panel */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Search Order ID</label>
          <input
            type="text"
            placeholder="e.g. 12"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Order Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW">New</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="PROCESSING">Processing</option>
            <option value="PACKED">Packed</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Order Date</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
          />
        </div>
      </div>

      {/* Table grid */}
      {isLoading ? (
        <div className="flex py-20 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400">
          <p className="text-sm font-semibold">No historical orders match the filters.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Order Date</th>
                  <th className="px-6 py-4">Subtotal</th>
                  <th className="px-6 py-4">Total (GST Incl)</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredOrders.map(order => (
                  <tr key={order.order_id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-800">#{order.order_id}</td>
                    <td className="px-6 py-4 text-xs text-slate-500">{formatDate(order.order_date)}</td>
                    <td className="px-6 py-4 font-medium text-slate-600">{formatCurrency(order.subtotal)}</td>
                    <td className="px-6 py-4 font-bold text-brand-accent">{formatCurrency(order.total_amount)}</td>
                    <td className="px-6 py-4"><StatusBadge status={order.status} /></td>
                    <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                      <button
                        onClick={() => navigate(`/user/orders?id=${order.order_id}`)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                        title="View Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => navigate(`/user/reorder?orderId=${order.order_id}`)}
                        className="rounded-lg bg-brand-blue/10 p-2 text-brand-blue hover:bg-brand-blue hover:text-white"
                        title="Reorder items"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderHistoryPage;
