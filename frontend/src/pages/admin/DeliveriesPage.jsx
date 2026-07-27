import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Truck, Map, UserCheck, CheckCircle } from 'lucide-react';
import deliveryService from '../../services/deliveryService.js';
import staffService from '../../services/api.js'; // consolidate staff call
import DataTable from '../../components/ui/DataTable.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import { formatDate } from '../../utils/formatDate.js';

export const DeliveriesPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [deliveries, setDeliveries] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Assignment Modal State
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedDeliveryId, setSelectedDeliveryId] = useState(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status Modal State
  const [statusOpen, setStatusOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('');

  const loadData = async () => {
    try {
      setIsLoading(true);
      const list = await deliveryService.getAll();
      setDeliveries(list);

      // Load staff list to filter active delivery roles
      const staffRes = await staffService.get('/staff');
      setStaffList(staffRes.data.filter(s => s.staff_role === 'DELIVERED_MANAGER' || s.staff_role === 'DELIVERY_MANAGER' || s.status === 'ACTIVE'));
    } catch (e) {
      console.error("Failed to load deliveries data", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // If redirected with orderId to dispatch, automatically open assignment modal
    const orderIdParam = searchParams.get('orderId');
    if (orderIdParam && deliveries.length > 0) {
      const match = deliveries.find(d => d.order_id === parseInt(orderIdParam));
      if (match && match.delivery_status === 'PENDING') {
        setSelectedDeliveryId(match.delivery_id);
        setAssignOpen(true);
      }
    }
  }, [searchParams, deliveries.length]);

  const handleOpenAssign = (id) => {
    setSelectedDeliveryId(id);
    setAssignOpen(true);
  };

  const handleAssignStaff = async (e) => {
    e.preventDefault();
    if (!selectedStaffId) return;

    setIsSubmitting(true);
    try {
      await deliveryService.assign(selectedDeliveryId, selectedStaffId);
      setAssignOpen(false);
      setSelectedStaffId('');
      loadData();
    } catch (e) {
      console.error("Assignment failed", e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenStatus = (id, currentStatus) => {
    setSelectedDeliveryId(id);
    if (currentStatus === 'ASSIGNED') {
      setTargetStatus('DISPATCHED');
    } else if (currentStatus === 'DISPATCHED') {
      setTargetStatus('IN TRANSIT');
    } else if (currentStatus === 'IN TRANSIT') {
      setTargetStatus('DELIVERED');
    }
    setStatusOpen(true);
  };

  const handleUpdateStatus = async () => {
    setIsSubmitting(true);
    try {
      await deliveryService.updateStatus(selectedDeliveryId, targetStatus);
      setStatusOpen(false);
      loadData();
    } catch (e) {
      console.error("Failed to update shipment status", e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns = [
    { header: 'Delivery ID', accessor: 'delivery_id', cell: (row) => <span className="font-bold">#DLV-{row.delivery_id}</span> },
    { header: 'Order Ref', accessor: 'order_id', cell: (row) => <span className="font-semibold">#{row.order_id}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => <span className="font-bold text-slate-800">{row.business_name}</span> },
    { header: 'Delivery Destination', accessor: 'delivery_address', cell: (row) => <span className="text-xs text-slate-500 max-w-xs block truncate">{row.delivery_address}</span> },
    { header: 'Assigned Courier', accessor: 'delivery_staff_name', cell: (row) => <span className="text-xs font-semibold text-slate-600">{row.delivery_staff_name || 'Unassigned'}</span> },
    { header: 'Dispatch Date', accessor: 'dispatch_date', cell: (row) => <span className="text-xs text-slate-400">{row.dispatch_date ? formatDate(row.dispatch_date) : '-'}</span> },
    { header: 'Delivery Status', accessor: 'delivery_status', cell: (row) => <StatusBadge status={row.delivery_status} /> },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <div className="flex items-center gap-2">
          {row.delivery_status === 'PENDING' && (
            <button
              onClick={() => handleOpenAssign(row.delivery_id)}
              className="rounded bg-brand-blue hover:bg-brand-navy text-white px-3 py-1.5 text-xs font-semibold"
            >
              Assign Staff
            </button>
          )}

          {['ASSIGNED', 'DISPATCHED', 'IN TRANSIT'].includes(row.delivery_status) && (
            <button
              onClick={() => handleOpenStatus(row.delivery_id, row.delivery_status)}
              className="rounded bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-semibold"
            >
              Update Status
            </button>
          )}

          {row.delivery_status !== 'DELIVERED' && (
            <button
              onClick={() => navigate(`/admin/deliveries/routes?destination=${row.city === 'Noida' ? row.business_name : 'Wellness Chemist'}`)}
              className="rounded border border-slate-200 hover:bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 flex items-center gap-1 font-semibold"
            >
              <Map className="h-3.5 w-3.5" /> Dijkstra Path
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Delivery Logistics Board</h1>
          <p className="text-xs text-slate-500">Track distribution states, assign courier staff, and compute optimal routes.</p>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={deliveries}
        isLoading={isLoading}
        emptyMessage="No wholesale shipments enqueued currently."
        searchPlaceholder="Filter by client..."
        searchKey="business_name"
      />

      {/* Assign Courier Modal */}
      <Modal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Delivery Courier Staff"
        size="sm"
      >
        <form onSubmit={handleAssignStaff} className="space-y-4 text-xs font-semibold text-slate-600">
          <div>
            <label className="block mb-1 text-slate-500">Available Delivery Staff</label>
            <select
              required
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            >
              <option value="">Select courier staff...</option>
              {staffList.map(s => (
                <option key={s.staff_id} value={s.staff_id}>{s.staff_name} ({s.staff_role.replace('_', ' ')})</option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <button
              type="button"
              onClick={() => setAssignOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              type="submit"
              variant="navy"
              isLoading={isSubmitting}
              className="px-5 text-xs py-3"
            >
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Shipment Status Modal */}
      <Modal
        isOpen={statusOpen}
        onClose={() => setStatusOpen(false)}
        title="Advance Shipment Progress"
        size="sm"
      >
        <div className="space-y-4 text-xs font-semibold text-slate-600">
          <p className="text-slate-500 leading-normal">
            Update this shipment's state to <strong className="text-brand-blue font-bold">{targetStatus}</strong>?
            This will automatically update the corresponding order status to keep tracking unified.
          </p>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setStatusOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              variant="navy"
              onClick={handleUpdateStatus}
              isLoading={isSubmitting}
              className="px-5 text-xs py-3"
            >
              Update Status
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default DeliveriesPage;
