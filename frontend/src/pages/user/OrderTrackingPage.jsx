import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import UserOrderDetails from './UserOrderDetails.jsx';

export const OrderTrackingPage = () => {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId');

  return (
    <div className="space-y-6 animate-slideup">
      <div className="flex items-center gap-3">
        <Link to="/user/orders" className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Order tracking</h1>
          <p className="text-xs text-slate-500">Live distribution progress for wholesale invoice #{orderId}</p>
        </div>
      </div>

      {orderId ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <UserOrderDetails orderId={orderId} />
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400">
          <p className="text-sm font-semibold">No order ID specified for tracking.</p>
          <Link to="/user/orders" className="text-xs font-semibold text-brand-accent hover:underline mt-2 inline-block">Go to My Orders</Link>
        </div>
      )}
    </div>
  );
};

export default OrderTrackingPage;
