import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Eye, Truck, RotateCcw } from 'lucide-react';
import orderService from '../../services/orderService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import UserOrderDetails from './UserOrderDetails.jsx';

export const MyOrdersPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('active'); // 'active', 'completed', 'cancelled'
  const [isLoading, setIsLoading] = useState(true);
  
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      const data = await orderService.getMyOrders();
      setOrders(data);
    } catch (e) {
      console.error("Failed to load user orders", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // Sync modal with URL search param
  useEffect(() => {
    const orderId = searchParams.get('id');
    if (orderId) {
      setSelectedOrderId(parseInt(orderId));
      setDetailsOpen(true);
    }
  }, [searchParams]);

  const handleOpenDetails = (id) => {
    setSearchParams({ id });
  };

  const handleCloseDetails = () => {
    setSelectedOrderId(null);
    setDetailsOpen(false);
    setSearchParams({});
  };

  // Filter orders based on tabs
  const filteredOrders = React.useMemo(() => {
    if (activeTab === 'active') {
      return orders.filter(o => ['NEW', 'ACCEPTED', 'PROCESSING', 'PACKED', 'DISPATCHED'].includes(o.status));
    } else if (activeTab === 'completed') {
      return orders.filter(o => o.status === 'DELIVERED');
    } else {
      return orders.filter(o => ['CANCELLED', 'REJECTED'].includes(o.status));
    }
  }, [orders, activeTab]);

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Your Wholesale Orders</h1>
        <p className="text-xs text-slate-500">Track current distribution progress or reorder past stock.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'active', name: 'Active Orders' },
          { id: 'completed', name: 'Completed / Delivered' },
          { id: 'cancelled', name: 'Cancelled / Rejected' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all ${activeTab === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {/* Orders Grid */}
      {isLoading ? (
        <div className="flex py-20 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400">
          <p className="text-sm font-semibold">No orders found in this category.</p>
          <p className="text-xs mt-1">Place a bulk order in medicine catalogue to start.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOrders.map(order => (
            <div 
              key={order.order_id}
              className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 shadow-sm space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-800">Order #{order.order_id}</span>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-xs text-slate-400 font-semibold">{formatDate(order.order_date)}</p>
                <div className="pt-2 text-xs text-slate-500 font-medium">
                  <p>Bill subtotal: {formatCurrency(order.subtotal)}</p>
                  {parseFloat(order.discount_amount) > 0 && (
                    <p className="text-emerald-600 font-semibold">Discount ({order.discount_percentage}%): -{formatCurrency(order.discount_amount)}</p>
                  )}
                  <p>Grand total (Incl. GST): <strong className="text-brand-accent text-sm font-bold">{formatCurrency(order.total_amount)}</strong></p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-4 border-t border-slate-100">
                <button
                  onClick={() => handleOpenDetails(order.order_id)}
                  className="flex-1 rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Eye className="h-4 w-4" /> View Details
                </button>
                {activeTab === 'completed' && (
                  <button
                    onClick={() => navigate(`/user/reorder?orderId=${order.order_id}`)}
                    className="flex-1 rounded-lg bg-brand-blue/10 py-2 text-xs font-semibold text-brand-blue hover:bg-brand-blue hover:text-white flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="h-4 w-4" /> Reorder Stock
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Details Modal */}
      <Modal
        isOpen={detailsOpen}
        onClose={handleCloseDetails}
        title={selectedOrderId ? `Order details #${selectedOrderId}` : "Order Information"}
        size="lg"
      >
        {selectedOrderId && (
          <UserOrderDetails 
            orderId={selectedOrderId} 
            onClose={handleCloseDetails}
          />
        )}
      </Modal>
    </div>
  );
};

export default MyOrdersPage;
