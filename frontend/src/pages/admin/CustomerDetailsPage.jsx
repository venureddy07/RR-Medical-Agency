import React, { useEffect, useState, useContext } from 'react';
import { ShieldCheck, UserX, UserCheck, AlertCircle, Calendar } from 'lucide-react';
import customerService from '../../services/customerService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Button from '../../components/ui/Button.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import useToast from '../../hooks/useToast.js';
import { AuthContext } from '../../context/AuthContext.jsx';

export const CustomerDetailsPage = ({ customerId, onClose, onDeleteTrigger }) => {
  const { showToast } = useToast();
  const { user: loggedInUser } = useContext(AuthContext);
  const reqUserRole = loggedInUser?.role;
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Status dialogs
  const [statusOpen, setStatusOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Discount variables
  const [custType, setCustType] = useState('REGULAR');
  const [discountPct, setDiscountPct] = useState('0');
  const [discountEnabled, setDiscountEnabled] = useState('NO');
  const [discountLoading, setDiscountLoading] = useState(false);

  const fetchDetails = async () => {
    try {
      setIsLoading(true);
      const res = await customerService.getById(customerId);
      setData(res);
    } catch (e) {
      console.error("Failed to load customer profile details", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [customerId]);

  useEffect(() => {
    if (data && data.customer) {
      setCustType(data.customer.customer_type || 'REGULAR');
      setDiscountPct(data.customer.default_discount_percentage || '0');
      setDiscountEnabled(data.customer.discount_enabled || 'NO');
    }
  }, [data]);

  const handleSaveDiscount = async () => {
    setDiscountLoading(true);
    try {
      await customerService.updateDiscount(customerId, custType, parseFloat(discountPct) || 0, discountEnabled);
      showToast('Discount profile updated successfully!', 'success');
      fetchDetails();
    } catch (e) {
      console.error("Failed to update discount profile", e);
      showToast('Error updating discount profile: ' + (e.response?.data?.message || e.message), 'error');
    } finally {
      setDiscountLoading(false);
    }
  };

  const handleStatusChange = async () => {
    setActionLoading(true);
    try {
      await customerService.updateStatus(customerId, targetStatus);
      showToast(`Account status updated to ${targetStatus} successfully!`, 'success');
      setStatusOpen(false);
      fetchDetails();
      if (targetStatus === 'ACTIVE' || targetStatus === 'BLOCKED') {
        // Option to close modal after action
        if (onClose) onClose();
      }
    } catch (e) {
      console.error("Failed to update account status", e);
      showToast('Failed to update account status: ' + (e.response?.data?.message || e.message), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const triggerStatusConfirm = (status) => {
    setTargetStatus(status);
    setStatusOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <p className="text-xs text-slate-400 text-center py-6">Customer profile data not found.</p>
    );
  }

  const handleDeleteClick = () => {
    if (onDeleteTrigger) {
      onDeleteTrigger(customerId);
    }
  };

  const { customer, stats, recentOrders } = data;

  return (
    <div className="space-y-4 text-slate-700 text-xs animate-slideup">
      {/* Header Info */}
      <div className="flex justify-between items-start border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">{customer.business_name}</h2>
          <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Owner: <strong className="text-slate-650 font-bold">{customer.contact_person}</strong></p>
        </div>
        <StatusBadge status={customer.status} />
      </div>

      {/* Grid: 2 Columns */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 bg-slate-50 border border-slate-100 rounded-xl p-4">
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Client ID</span>
          <span className="font-bold text-slate-700">#B2B-{customer.customer_id}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Business Type</span>
          <span className="font-bold text-slate-700">{customer.business_type}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Drug License No.</span>
          <span className="font-mono font-bold text-slate-700">{customer.drug_license_number}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">GSTIN Number</span>
          <span className="font-mono font-bold text-slate-700">{customer.gst_number}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Email Address</span>
          <span className="font-bold text-slate-700">{customer.email}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Phone Number</span>
          <span className="font-bold text-slate-700">{customer.phone}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Customer Since</span>
          <span className="font-bold text-slate-700">{formatDate(customer.created_at).split(',')[0]}</span>
        </div>
        <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
          <span className="text-slate-400 font-semibold">Discount Profile</span>
          <span className="font-bold text-brand-accent">{customer.customer_type} ({customer.default_discount_percentage}%)</span>
        </div>
        <div className="flex justify-between pb-0">
          <span className="text-slate-400 font-semibold">Total Orders</span>
          <span className="font-bold text-slate-700">{stats.total_orders} ({formatCurrency(stats.total_purchase)} delivered)</span>
        </div>
        <div className="flex justify-between pb-0">
          <span className="text-slate-400 font-semibold">Account Status</span>
          <span className="font-bold text-slate-700">{customer.account_status}</span>
        </div>
      </div>

      {/* Address */}
      <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-start gap-2">
        <span className="text-slate-400 font-semibold min-w-[110px] shrink-0">Business Address</span>
        <span className="font-semibold text-slate-700 leading-relaxed">
          {customer.address}, {customer.city}, {customer.state} - {customer.pin_code}
        </span>
      </div>

      {/* Admin Discount Editor */}
      {(reqUserRole === 'SUPER_ADMIN' || reqUserRole === 'ADMIN') && (
        <div className="border border-slate-200 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Configure Discount Profile</span>
            <Button
              variant="outline"
              onClick={handleSaveDiscount}
              isLoading={discountLoading}
              className="text-[10px] py-1 px-3"
            >
              Update Settings
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <span className="text-[10px] text-slate-400 font-semibold block mb-0.5">Type</span>
              <select
                value={custType}
                onChange={(e) => setCustType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs font-semibold focus:outline-none focus:border-brand-accent text-slate-700"
              >
                <option value="REGULAR">REGULAR</option>
                <option value="LOYAL">LOYAL</option>
                <option value="PREMIUM">PREMIUM</option>
              </select>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-semibold block mb-0.5">Percentage (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs font-semibold focus:outline-none focus:border-brand-accent text-slate-700"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-semibold block mb-0.5">Enabled</span>
              <select
                value={discountEnabled}
                onChange={(e) => setDiscountEnabled(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-xs font-semibold focus:outline-none focus:border-brand-accent text-slate-700"
              >
                <option value="YES">YES</option>
                <option value="NO">NO</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Action Row */}
      <div className="flex justify-between items-center border-t border-slate-100 pt-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          {/* Actions for SUPER_ADMIN or ADMIN */}
          {(reqUserRole === 'SUPER_ADMIN' || reqUserRole === 'ADMIN') && (
            <>
              {customer.status === 'PENDING' && (
                <>
                  <Button
                    variant="success"
                    onClick={() => triggerStatusConfirm('ACTIVE')}
                    className="text-xs py-1.5 px-4 font-bold"
                  >
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => triggerStatusConfirm('BLOCKED')}
                    className="text-xs py-1.5 px-4 font-bold"
                  >
                    Reject
                  </Button>
                </>
              )}
              {customer.status === 'ACTIVE' && (
                <Button
                  variant="danger"
                  onClick={() => triggerStatusConfirm('BLOCKED')}
                  className="text-xs py-1.5 px-4 font-bold"
                >
                  Deactivate
                </Button>
              )}
              {customer.status === 'BLOCKED' && (
                <Button
                  variant="success"
                  onClick={() => triggerStatusConfirm('ACTIVE')}
                  className="text-xs py-1.5 px-4 font-bold"
                >
                  Activate
                </Button>
              )}
              <Button
                variant="outline"
                onClick={handleDeleteClick}
                className="text-xs py-1.5 px-4 font-bold text-danger hover:bg-danger/10 border-danger/20 hover:border-danger/30"
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Confirm status update dialog */}
      <ConfirmDialog
        isOpen={statusOpen}
        onClose={() => setStatusOpen(false)}
        onConfirm={handleStatusChange}
        title={`Change Account Status`}
        message={`Are you sure you want to update ${customer.business_name} status to ${targetStatus}? This will log the action and toggle their login capabilities.`}
        confirmText="Confirm Status Change"
        variant={targetStatus === 'BLOCKED' ? 'danger' : 'success'}
      />
    </div>
  );
};

export default CustomerDetailsPage;
