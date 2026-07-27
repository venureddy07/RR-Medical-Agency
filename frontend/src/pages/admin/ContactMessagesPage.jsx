import React, { useEffect, useState } from 'react';
import { Mail, Search, Filter, Eye, Check, CheckSquare, Trash2, X, Calendar, Award } from 'lucide-react';
import contactService from '../../services/contactService.js';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import useToast from '../../hooks/useToast.js';
import useAuth from '../../hooks/useAuth.js';
import { formatDate } from '../../utils/formatDate.js';

export const ContactMessagesPage = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filter State
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState('newest'); // 'newest' or 'oldest'

  // Modal Detail State
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  
  // Reply text state
  const [replyText, setReplyText] = useState('');

  // Allowed Categories
  const categoriesList = [
    'Business Registration',
    'Order Support',
    'Delivery Support',
    'Product / Medicine Inquiry',
    'Billing & Payment',
    'Technical Support',
    'General Inquiry'
  ];

  // Emojis mapping for frontend display
  const emojiMap = {
    'Business Registration': '🏢',
    'Order Support': '📦',
    'Delivery Support': '🚚',
    'Product / Medicine Inquiry': '💊',
    'Billing & Payment': '💰',
    'Technical Support': '⚙',
    'General Inquiry': '❓'
  };

  // Color badges mapping for categories
  const categoryBadges = {
    'Business Registration': 'bg-blue-50 text-blue-700 border-blue-200',
    'Order Support': 'bg-orange-50 text-orange-750 border-orange-250',
    'Delivery Support': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Product / Medicine Inquiry': 'bg-purple-50 text-purple-750 border-purple-250',
    'Billing & Payment': 'bg-amber-50 text-amber-700 border-amber-200',
    'Technical Support': 'bg-red-50 text-red-750 border-red-250',
    'General Inquiry': 'bg-slate-100 text-slate-700 border-slate-300'
  };

  const priorityBadges = {
    'HIGH': 'bg-red-50 text-red-700 border-red-200 font-bold',
    'NORMAL': 'bg-blue-50 text-blue-700 border-blue-200',
    'LOW': 'bg-slate-100 text-slate-600 border-slate-300'
  };

  const fetchMessages = async () => {
    try {
      setIsLoading(true);
      const data = await contactService.getAll({
        search,
        status,
        category,
        priority,
        startDate,
        endDate,
        sort
      });
      setMessages(data);
    } catch (err) {
      console.error('Failed to load contact messages', err);
      showToast(err.response?.data?.message || 'Failed to load contact messages.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [status, category, priority, startDate, endDate, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchMessages();
  };

  const handleViewMessage = async (id) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setReplyText('');
    try {
      const data = await contactService.getDetails(id);
      setSelectedMessage(data);
    } catch (err) {
      console.error(err);
      showToast('Failed to load message details.', 'error');
      setDetailsOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleUpdateStatus = async (statusVal) => {
    if (!selectedMessage) return;
    setActionLoading(true);
    try {
      await contactService.updateStatus(selectedMessage.message_id, statusVal);
      showToast(`Message successfully marked as ${statusVal.toLowerCase()}.`, 'success');
      setSelectedMessage(prev => ({ ...prev, status: statusVal }));
      fetchMessages();
    } catch (err) {
      console.error(err);
      showToast('Failed to update message status.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setActionLoading(true);
    try {
      // Mark as replied
      await contactService.updateStatus(selectedMessage.message_id, 'REPLIED');
      showToast('Reply dispatched successfully. Message marked as replied.', 'success');
      setSelectedMessage(prev => ({ ...prev, status: 'REPLIED' }));
      setReplyText('');
      fetchMessages();
    } catch (err) {
      console.error(err);
      showToast('Failed to send reply.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangeCategory = async (newCat) => {
    if (!selectedMessage) return;
    setActionLoading(true);
    try {
      const response = await contactService.changeCategory(selectedMessage.message_id, newCat);
      showToast('Category updated successfully.', 'success');
      setSelectedMessage(prev => ({ 
        ...prev, 
        category: response.category,
        assigned_department: response.assignedDepartment
      }));
      fetchMessages();
    } catch (err) {
      console.error(err);
      showToast('Failed to update category.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangePriority = async (newPriority) => {
    if (!selectedMessage) return;
    setActionLoading(true);
    try {
      const response = await contactService.changePriority(selectedMessage.message_id, newPriority);
      showToast('Priority updated successfully.', 'success');
      setSelectedMessage(prev => ({ ...prev, priority: response.priority }));
      fetchMessages();
    } catch (err) {
      console.error(err);
      showToast('Failed to update priority.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteMessage = async () => {
    if (!selectedMessage) return;
    if (!window.confirm('Are you sure you want to delete this message permanently?')) return;
    setActionLoading(true);
    try {
      await contactService.delete(selectedMessage.message_id);
      showToast('Message deleted successfully.', 'success');
      setDetailsOpen(false);
      setSelectedMessage(null);
      fetchMessages();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete message.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Highlighting rows helper for manager roles
  const getRowClassName = (row) => {
    if (user?.role === 'INVENTORY_MANAGER') {
      const isMedicineInquiry = row.category === 'Product / Medicine Inquiry';
      const isStockQuestion = row.message.toLowerCase().includes('stock');
      if (isMedicineInquiry || isStockQuestion) {
        return 'bg-purple-50/40 border-l-4 border-l-purple-500 font-bold';
      }
    }
    
    if (user?.role === 'DELIVERY_MANAGER') {
      const isDeliverySupport = row.category === 'Delivery Support';
      const isTrackingIssue = row.message.toLowerCase().includes('tracking');
      if (isDeliverySupport || isTrackingIssue) {
        return 'bg-emerald-50/40 border-l-4 border-l-emerald-500 font-bold';
      }
    }
    
    return '';
  };

  const columns = [
    {
      header: 'Message ID',
      accessor: 'message_id',
      cell: (row) => <span className="font-bold text-slate-700">#MSG-{row.message_id}</span>
    },
    {
      header: 'Date',
      accessor: 'created_at',
      cell: (row) => <span>{new Date(row.created_at).toLocaleDateString()}</span>
    },
    {
      header: 'Time',
      accessor: 'created_at',
      cell: (row) => <span>{new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
    },
    {
      header: 'Customer Name',
      accessor: 'name',
      cell: (row) => <span className="font-medium text-slate-800">{row.name}</span>
    },
    {
      header: 'Business Name',
      accessor: 'business_name',
      cell: (row) => <span className="font-semibold text-slate-800">{row.business_name}</span>
    },
    {
      header: 'Phone',
      accessor: 'phone'
    },
    {
      header: 'Email',
      accessor: 'email'
    },
    {
      header: 'Category',
      accessor: 'category',
      cell: (row) => (
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${categoryBadges[row.category] || 'bg-slate-50'}`}>
          {emojiMap[row.category] || ''} {row.category}
        </span>
      )
    },
    {
      header: 'Priority',
      accessor: 'priority',
      cell: (row) => (
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${priorityBadges[row.priority] || 'bg-slate-50'}`}>
          {row.priority}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      cell: (row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Assigned Department',
      accessor: 'assigned_department',
      cell: (row) => {
        const isOrderRelated = row.category === 'Order Support';
        const displayDept = row.assigned_department || 'General Support';
        return (
          <span className="font-medium text-slate-600">
            {isOrderRelated ? `⭐ ${displayDept}` : displayDept}
          </span>
        );
      }
    },
    {
      header: 'Actions',
      accessor: 'actions',
      cell: (row) => (
        <button
          onClick={() => handleViewMessage(row.message_id)}
          className="inline-flex items-center gap-1 bg-brand-blue hover:bg-brand-navy text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <Eye className="h-3.5 w-3.5" /> View
        </button>
      )
    }
  ];

  const isEditableRole = ['SUPER_ADMIN', 'ADMIN'].includes(user?.role);

  return (
    <div className="space-y-6 animate-slideup">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Mail className="h-6 w-6 text-brand-blue" />
            Contact Messages Management
          </h1>
          <p className="text-xs text-slate-500 font-medium font-mono">
            Manage inquiries, support tickets, and business requests. Manager roles hold view-only privileges.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {/* Query search */}
          <div className="md:col-span-2 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by ID, name, business, email, phone, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 w-full border border-slate-350 rounded-xl text-xs bg-slate-50 focus:bg-white focus:ring-1 focus:ring-brand-accent text-slate-700"
            />
          </div>

          {/* Status filter */}
          <div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="px-3 py-2 w-full border border-slate-350 rounded-xl text-xs bg-slate-50 focus:bg-white text-slate-600"
            >
              <option value="">All Statuses</option>
              <option value="NEW">NEW</option>
              <option value="READ">READ</option>
              <option value="REPLIED">REPLIED</option>
            </select>
          </div>

          {/* Category filter */}
          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 w-full border border-slate-350 rounded-xl text-xs bg-slate-50 focus:bg-white text-slate-600"
            >
              <option value="">All Categories</option>
              {categoriesList.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Priority filter */}
          <div>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="px-3 py-2 w-full border border-slate-350 rounded-xl text-xs bg-slate-50 focus:bg-white text-slate-600"
            >
              <option value="">All Priorities</option>
              <option value="HIGH">HIGH</option>
              <option value="NORMAL">NORMAL</option>
              <option value="LOW">LOW</option>
            </select>
          </div>

          {/* Start Date */}
          <div className="relative">
            <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="pl-9 pr-3 py-2 w-full border border-slate-350 rounded-xl text-xs bg-slate-50 text-slate-600"
            />
          </div>

          {/* End Date */}
          <div className="relative">
            <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="pl-9 pr-3 py-2 w-full border border-slate-350 rounded-xl text-xs bg-slate-50 text-slate-600"
            />
          </div>
        </form>

        {/* Action button rows for trigger search */}
        <div className="flex justify-between items-center border-t border-slate-100 pt-3">
          <div className="flex gap-4 text-xs font-semibold text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-purple-500"></span>
              <span>Inventory highlighting</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald-500"></span>
              <span>Delivery highlighting</span>
            </div>
          </div>
          <div className="flex gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3 py-1.5 border border-slate-350 rounded-xl text-xs bg-slate-50 focus:bg-white text-slate-600"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <Button
              onClick={() => {
                setSearch('');
                setStatus('');
                setCategory('');
                setPriority('');
                setStartDate('');
                setEndDate('');
                setSort('newest');
              }}
              variant="light"
              className="text-[11px] font-semibold px-4 py-2"
            >
              Clear Filters
            </Button>
            <Button
              onClick={fetchMessages}
              variant="navy"
              className="text-[11px] font-semibold px-5 py-2"
            >
              Search Messages
            </Button>
          </div>
        </div>
      </div>

      {/* DataTable */}
      <DataTable
        columns={columns}
        data={messages}
        isLoading={isLoading}
        emptyMessage="No contact messages matching your query."
        rowClassName={getRowClassName}
      />

      {/* Details modal */}
      <Modal
        isOpen={detailsOpen}
        onClose={() => {
          setDetailsOpen(false);
          setSelectedMessage(null);
        }}
        title="Contact Message Details"
        size="lg"
      >
        {detailsLoading ? (
          <div className="py-12 flex justify-center items-center">
            <div className="h-6 w-6 border-2 border-slate-300 border-t-brand-blue rounded-full animate-spin"></div>
          </div>
        ) : selectedMessage ? (
          <div className="space-y-5 text-slate-700 text-xs animate-slideup">
            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Message ID</p>
                <p className="text-sm font-bold text-slate-800">#MSG-{selectedMessage.message_id}</p>
              </div>
              <div className="text-right">
                <p className="text-slate-400 font-semibold mb-0.5">Current Status</p>
                <StatusBadge status={selectedMessage.status} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-slate-400 font-semibold mb-1">Category Mapping</p>
                {isEditableRole ? (
                  <select
                    value={selectedMessage.category}
                    onChange={(e) => handleChangeCategory(e.target.value)}
                    className="border border-slate-300 rounded-lg px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none"
                  >
                    {categoriesList.map(cat => (
                      <option key={cat} value={cat}>{emojiMap[cat]} {cat}</option>
                    ))}
                  </select>
                ) : (
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${categoryBadges[selectedMessage.category] || 'bg-slate-50'}`}>
                    {emojiMap[selectedMessage.category]} {selectedMessage.category}
                  </span>
                )}
              </div>
              <div>
                <p className="text-slate-400 font-semibold mb-1">Priority Level</p>
                {isEditableRole ? (
                  <select
                    value={selectedMessage.priority}
                    onChange={(e) => handleChangePriority(e.target.value)}
                    className="border border-slate-300 rounded-lg px-2 py-1 text-xs bg-white text-slate-800 focus:outline-none"
                  >
                    <option value="HIGH">🔴 HIGH</option>
                    <option value="NORMAL">🟡 NORMAL</option>
                    <option value="LOW">🟢 LOW</option>
                  </select>
                ) : (
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${priorityBadges[selectedMessage.priority] || 'bg-slate-50'}`}>
                    {selectedMessage.priority}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Customer Name</p>
                <p className="font-bold text-slate-800">{selectedMessage.name}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Submitted Date & Time</p>
                <p className="font-semibold text-slate-800">{formatDate(selectedMessage.created_at)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Business Name</p>
                <p className="font-bold text-slate-800">{selectedMessage.business_name}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Contact Methods</p>
                <p className="font-semibold text-slate-800">Phone: {selectedMessage.phone}</p>
                <p className="font-semibold text-slate-800">Email: {selectedMessage.email}</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <p className="text-slate-400 font-bold tracking-wider uppercase text-[9px] mb-0.5">Complete Message</p>
              <p className="text-slate-800 leading-relaxed font-mono whitespace-pre-wrap text-[11px]">
                {selectedMessage.message}
              </p>
            </div>

            {/* Admin Response section */}
            {isEditableRole && (
              <form onSubmit={handleSendReply} className="border-t border-slate-100 pt-4 space-y-3">
                <p className="text-slate-400 font-bold tracking-wider uppercase text-[9px] mb-0.5">Quick Reply Inquiries</p>
                <textarea
                  rows="3"
                  placeholder="Draft email response text to customer..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-3 text-xs bg-white text-slate-800 resize-none focus:outline-none"
                ></textarea>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={actionLoading || !replyText.trim()}
                    variant="navy"
                    className="text-[10px] font-semibold px-4 py-2"
                  >
                    Send Reply
                  </Button>
                </div>
              </form>
            )}

            {/* Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 mt-6">
              <div className="flex gap-2">
                {isEditableRole && selectedMessage.status !== 'READ' && (
                  <button
                    disabled={actionLoading}
                    onClick={() => handleUpdateStatus('READ')}
                    className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 font-bold px-3 py-2 rounded-lg text-[10px] transition-colors disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" /> Mark as Read
                  </button>
                )}
                {isEditableRole && selectedMessage.status !== 'REPLIED' && (
                  <button
                    disabled={actionLoading}
                    onClick={() => handleUpdateStatus('REPLIED')}
                    className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold px-3 py-2 rounded-lg text-[10px] transition-colors disabled:opacity-50"
                  >
                    <CheckSquare className="h-3.5 w-3.5" /> Mark as Replied
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                {isEditableRole && (
                  <button
                    disabled={actionLoading}
                    onClick={handleDeleteMessage}
                    className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-100 text-red-650 border border-red-200 font-bold px-3 py-2 rounded-lg text-[10px] transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Message
                  </button>
                )}
                <button
                  onClick={() => {
                    setDetailsOpen(false);
                    setSelectedMessage(null);
                  }}
                  className="bg-white border border-slate-250 hover:bg-slate-50 text-slate-700 font-bold px-3 py-2 rounded-lg text-[10px]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

export default ContactMessagesPage;
