import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, AlertCircle, RefreshCw } from 'lucide-react';
import orderService from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import OrderDetailsPage from './OrderDetailsPage.jsx';

export const OrdersPage = () => {
  const navigate = useNavigate();
  const [activeQueue, setActiveQueue] = useState('priority'); // 'fifo' (normal shops) or 'priority' (hospitals)
  const [orders, setOrders] = useState([]);
  const [queueSize, setQueueSize] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const fetchQueues = async () => {
    try {
      setIsLoading(true);
      const data = await orderService.getQueues(activeQueue);
      setOrders(data.orders);
      setQueueSize(data.size);
    } catch (e) {
      console.error("Failed to load order queues", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchQueues();
  }, [activeQueue]);

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Distribution Order Queue</h1>
          <p className="text-xs text-slate-500 font-medium">Process orders in FIFO or Priority sequence.</p>
        </div>

        <button
          onClick={fetchQueues}
          className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 p-2 text-slate-500 hover:text-slate-700 flex items-center gap-1 text-xs shrink-0 self-start sm:self-center"
        >
          <RefreshCw className="h-4 w-4" /> Refresh Queue
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'priority', name: 'Priority Queue (Hospitals)', desc: 'Precedence: Critical (3) -> Priority (2) -> Normal (1)' },
          { id: 'fifo', name: 'FIFO Normal Queue (Medical Shops)', desc: 'Precedence: Time of Placement (First-In, First-Out)' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveQueue(tab.id)}
            className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all text-left ${activeQueue === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            <span>{tab.name}</span>
            <span className="block text-[9px] font-normal lowercase text-slate-400 font-sans mt-0.5">{tab.desc}</span>
          </button>
        ))}
      </div>

      {/* Stats Alert banner */}
      <div className="bg-brand-light border border-slate-200 rounded-xl p-4 flex items-center justify-between text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-brand-accent" />
          <span>Currently enqueued pending orders: <strong className="text-brand-blue">{queueSize}</strong></span>
        </div>
        <span className="text-[10px] text-slate-400">
          {activeQueue === 'priority' ? 'Queue sorted dynamically by verified priority.' : 'Queue sorted strictly by date/timestamp.'}
        </span>
      </div>

      {/* Orders List */}
      {isLoading ? (
        <div className="flex py-20 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400">
          <p className="text-sm font-semibold">No pending orders in this queue.</p>
          <p className="text-xs mt-1">New requests from active shops will automatically enqueue here.</p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <th className="px-6 py-4">Queue spot</th>
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Business client</th>
                  <th className="px-6 py-4">Business Type</th>
                  <th className="px-6 py-4">Order Timestamp</th>
                  <th className="px-6 py-4">Total Amount</th>
                  <th className="px-6 py-4">Priority level</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {orders.map((order, idx) => (
                  <tr key={order.order_id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-bold text-brand-accent">#{idx + 1}</td>
                    <td className="px-6 py-4 font-bold">#{order.order_id}</td>
                    <td className="px-6 py-4 font-semibold text-slate-800">{order.business_name}</td>
                    <td className="px-6 py-4 text-xs text-slate-500">{order.business_type}</td>
                    <td className="px-6 py-4 text-xs text-slate-500">{formatDate(order.order_date)}</td>
                    <td className="px-6 py-4 font-bold text-slate-700">{formatCurrency(order.total_amount)}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${order.priority === 3 ? 'bg-danger/10 text-danger border border-danger/20' : order.priority === 2 ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-100 text-slate-600'}`}>
                        {order.priority === 3 ? '3 - Critical' : order.priority === 2 ? '2 - Priority' : '1 - Normal'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setSelectedOrderId(order.order_id);
                          setDetailsOpen(true);
                        }}
                        className="rounded-lg bg-brand-blue hover:bg-brand-navy text-white px-3.5 py-1.5 text-xs font-semibold shadow"
                      >
                        Process Order
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Modal */}
      <Modal
        isOpen={detailsOpen}
        onClose={() => {
          setDetailsOpen(false);
          setSelectedOrderId(null);
          fetchQueues();
        }}
        title="Order Details"
        size="md"
      >
        {selectedOrderId && (
          <OrderDetailsPage 
            orderId={selectedOrderId} 
            onClose={() => {
              setDetailsOpen(false);
              setSelectedOrderId(null);
              fetchQueues();
            }}
          />
        )}
      </Modal>
    </div>
  );
};

export default OrdersPage;
