import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, ShieldAlert } from 'lucide-react';
import customerService from '../../services/customerService.js';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import CustomerDetailsPage from './CustomerDetailsPage.jsx';

export const PendingAccountsPage = () => {
  const navigate = useNavigate();
  const [pendingList, setPendingList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const fetchPending = async () => {
    try {
      setIsLoading(true);
      const data = await customerService.getAll({ status: 'PENDING' });
      setPendingList(data);
    } catch (e) {
      console.error("Failed to load pending accounts", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleOpenDetails = (id) => {
    setSelectedCustomerId(id);
    setDetailsOpen(true);
  };

  const handleCloseDetails = () => {
    setSelectedCustomerId(null);
    setDetailsOpen(false);
    fetchPending();
  };

  const columns = [
    { header: 'ID', accessor: 'customer_id', cell: (row) => <span className="font-bold">#C-Req-{row.customer_id}</span> },
    { header: 'Business Name', accessor: 'business_name', cell: (row) => <span className="font-semibold text-slate-800">{row.business_name}</span> },
    { header: 'Type', accessor: 'business_type' },
    { header: 'Drug License', accessor: 'drug_license_number', cell: (row) => <span className="font-mono">{row.drug_license_number}</span> },
    { header: 'GSTIN', accessor: 'gst_number', cell: (row) => <span className="font-mono">{row.gst_number}</span> },
    { header: 'Contact Person', accessor: 'contact_person' },
    { header: 'Phone', accessor: 'phone' },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <button
          onClick={() => handleOpenDetails(row.customer_id)}
          className="rounded-lg bg-brand-blue hover:bg-brand-navy text-white px-3 py-1 text-xs font-medium"
        >
          Review Request
        </button>
      ) 
    }
  ];

  return (
    <div className="space-y-6 animate-slideup">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Pending Business Account Requests</h1>
        <p className="text-xs text-slate-500">Verify Drug License and GST credentials before authorizing portal credentials.</p>
      </div>

      <DataTable
        columns={columns}
        data={pendingList}
        isLoading={isLoading}
        emptyMessage="No pending business registration requests found."
      />

      {/* Details modal */}
      <Modal
        isOpen={detailsOpen}
        onClose={handleCloseDetails}
        title="Verify Registration Request"
        size="lg"
      >
        {selectedCustomerId && (
          <CustomerDetailsPage 
            customerId={selectedCustomerId} 
            onClose={handleCloseDetails}
          />
        )}
      </Modal>
    </div>
  );
};

export default PendingAccountsPage;
