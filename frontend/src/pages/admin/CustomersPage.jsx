import React, { useEffect, useState, useContext } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Users, UserX, UserCheck, Eye, Trash2 } from 'lucide-react';
import customerService from '../../services/customerService.js';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import CustomerDetailsPage from './CustomerDetailsPage.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { AuthContext } from '../../context/AuthContext.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import useToast from '../../hooks/useToast.js';

export const CustomersPage = () => {
  const { showToast } = useToast();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [activeTab, setActiveTab] = useState('active'); // 'active', 'pending', 'blocked'
  const [isLoading, setIsLoading] = useState(true);

  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  
  // Delete modal states
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteCustomerId, setDeleteCustomerId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      const data = await customerService.getAll();
      setCustomers(data);
    } catch (e) {
      console.error("Failed to load customer profiles", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Sync details modal with query parameter `?id=xxx`
  useEffect(() => {
    const custId = searchParams.get('id');
    if (custId) {
      setSelectedCustomerId(parseInt(custId));
      setDetailsOpen(true);
    }
  }, [searchParams]);

  const handleDeleteTrigger = (id) => {
    setDeleteCustomerId(id);
    setDeleteOpen(true);
  };

  const handleDeleteCustomer = async () => {
    if (!deleteCustomerId) return;
    setDeleteLoading(true);
    try {
      await customerService.deleteCustomer(deleteCustomerId);
      showToast('Customer profile permanently deleted.', 'success');
      setDeleteOpen(false);
      fetchCustomers();
    } catch (e) {
      console.error("Failed to delete customer profile", e);
      showToast(e.response?.data?.message || "Failed to delete customer profile.", 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleOpenDetails = (id) => {
    setSearchParams({ id });
  };

  const handleCloseDetails = () => {
    setSelectedCustomerId(null);
    setDetailsOpen(false);
    setSearchParams({});
    fetchCustomers(); // Re-fetch to update lists after status shifts
  };

  // Filter lists based on tab
  const filteredCustomers = React.useMemo(() => {
    if (activeTab === 'active') {
      return customers.filter(c => c.status === 'ACTIVE' || c.status === 'VERIFIED');
    } else if (activeTab === 'pending') {
      return customers.filter(c => c.status === 'PENDING');
    } else {
      return customers.filter(c => c.status === 'BLOCKED');
    }
  }, [customers, activeTab]);

  const columns = [
    { header: 'Client ID', accessor: 'customer_id', cell: (row) => <span className="font-bold">#CUST-{row.customer_id}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => (
      <div>
        <span className="font-semibold text-slate-800">{row.business_name}</span>
        <span className="block text-[10px] text-slate-400 font-mono">GST: {row.gst_number}</span>
      </div>
    ) },
    { header: 'Entity Type', accessor: 'business_type', cell: (row) => <span className="text-xs text-slate-500">{row.business_type}</span> },
    { header: 'Contact Person', accessor: 'contact_person', cell: (row) => (
      <div>
        <span>{row.contact_person}</span>
        <span className="block text-[10px] text-slate-400">{row.phone}</span>
      </div>
    ) },
    { header: 'City', accessor: 'city' },
    { header: 'Total Orders', accessor: 'total_orders', cell: (row) => <span className="font-semibold text-slate-500">{row.total_orders} orders</span> },
    { header: 'Sales Value', accessor: 'total_purchase_value', cell: (row) => <span className="font-bold text-brand-accent">{formatCurrency(row.total_purchase_value)}</span> },
    { header: 'Status', accessor: 'status', cell: (row) => <StatusBadge status={row.status} /> },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleOpenDetails(row.customer_id)}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-500 hover:text-brand-blue flex items-center gap-1 text-xs"
            title="View Profile"
          >
            <Eye className="h-4 w-4" /> View Profile
          </button>
          
          {user?.role === 'SUPER_ADMIN' && (
            <button
              onClick={() => handleDeleteTrigger(row.customer_id)}
              className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-danger"
              title="Delete Customer Permanently"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ) 
    }
  ];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Business Client Registry</h1>
        <p className="text-xs text-slate-500">Manage drug licenses, check GST profiles, and approve pending B2B accounts.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        {[
          { id: 'active', name: 'Active Accounts', icon: Users },
          { id: 'pending', name: 'Pending Request Forms', icon: UserCheck },
          { id: 'blocked', name: 'Blocked Accounts', icon: UserX }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all ${activeTab === tab.id ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
            >
              <Icon className="h-4 w-4" />
              {tab.name}
            </button>
          );
        })}
      </div>

      {/* Grid Table */}
      <DataTable
        columns={columns}
        data={filteredCustomers}
        isLoading={isLoading}
        emptyMessage={`No ${activeTab} business accounts found.`}
        searchPlaceholder="Filter by business name..."
        searchKey="business_name"
      />

      {/* Details Modal */}
      <Modal
        isOpen={detailsOpen}
        onClose={handleCloseDetails}
        title="Customer Details"
        size="md"
      >
        {selectedCustomerId && (
          <CustomerDetailsPage 
            customerId={selectedCustomerId} 
            onClose={handleCloseDetails}
            onDeleteTrigger={(id) => {
              handleCloseDetails();
              handleDeleteTrigger(id);
            }}
          />
        )}
      </Modal>

      {/* Confirm Permanent Delete Dialog */}
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteCustomer}
        title="Permanently Delete Customer?"
        message="This action cannot be undone. The registered business customer, login account, and associated transactional records will be permanently removed from RR MEDICAL AGENCY."
        confirmText="Delete Permanently"
        variant="danger"
      />
    </div>
  );
};

export default CustomersPage;
