import React from 'react';

export const StatusBadge = ({ status }) => {
  const normalized = status?.toUpperCase() || 'UNKNOWN';

  const styles = {
    // Order & Delivery Statuses
    NEW: "bg-blue-50 text-blue-700 border-blue-200",
    ACCEPTED: "bg-indigo-50 text-indigo-700 border-indigo-200",
    PROCESSING: "bg-amber-50 text-amber-700 border-amber-200",
    PACKED: "bg-purple-50 text-purple-700 border-purple-200",
    DISPATCHED: "bg-sky-50 text-sky-700 border-sky-200",
    'IN TRANSIT': "bg-cyan-50 text-cyan-700 border-cyan-200",
    DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
    CANCELLED: "bg-slate-100 text-slate-600 border-slate-300",

    // Account Statuses
    PENDING: "bg-amber-50 text-amber-700 border-amber-200",
    VERIFIED: "bg-indigo-50 text-indigo-700 border-indigo-200",
    ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
    BLOCKED: "bg-rose-50 text-rose-700 border-rose-200",

    // Contact Message Statuses
    READ: "bg-slate-100 text-slate-700 border-slate-300",
    REPLIED: "bg-emerald-50 text-emerald-700 border-emerald-200",

    // Stock Statuses
    AVAILABLE: "bg-emerald-50 text-emerald-700 border-emerald-200",
    'LOW STOCK': "bg-orange-50 text-orange-700 border-orange-200",
    'OUT OF STOCK': "bg-rose-50 text-rose-700 border-rose-200",
    INACTIVE: "bg-slate-100 text-slate-500 border-slate-300",

    // Expiry specific
    EXPIRED: "bg-red-50 text-red-700 border-red-200",
    DEACTIVATED: "bg-slate-100 text-slate-500 border-slate-300",
    
    // Payment Statuses
    PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
    'PARTIALLY PAID': "bg-indigo-50 text-indigo-700 border-indigo-200",
    UNPAID: "bg-amber-50 text-amber-700 border-amber-200",
    OVERDUE: "bg-rose-50 text-rose-700 border-rose-200",
    'ADVANCE PAID': "bg-cyan-50 text-cyan-700 border-cyan-200",
    'VERIFICATION PENDING': "bg-orange-50 text-orange-700 border-orange-200",

    // Ticket Statuses
    OPEN: "bg-blue-50 text-blue-700 border-blue-250",
    'IN PROGRESS': "bg-amber-50 text-amber-700 border-amber-250",
    'WAITING FOR CUSTOMER': "bg-purple-50 text-purple-700 border-purple-200",
    RESOLVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
    CLOSED: "bg-slate-100 text-slate-500 border-slate-300",

    // Priority badges
    LOW: "bg-green-50 text-green-700 border-green-200",
    MEDIUM: "bg-yellow-50 text-yellow-700 border-yellow-200",
    HIGH: "bg-orange-50 text-orange-700 border-orange-200",
    URGENT: "bg-red-50 text-red-700 border-red-200"
  };

  const defaultStyle = "bg-slate-50 text-slate-700 border-slate-200";

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${styles[normalized] || defaultStyle}`}>
      {status?.replace('_', ' ')}
    </span>
  );
};

export default StatusBadge;
