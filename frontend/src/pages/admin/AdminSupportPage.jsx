import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  MessageSquare, 
  Search, 
  Filter, 
  Download, 
  Send, 
  Paperclip, 
  X, 
  ArrowLeft, 
  User, 
  CheckCheck,
  Calendar,
  AlertTriangle,
  RefreshCw,
  UserPlus,
  FileText,
  Eye,
  Check
} from 'lucide-react';
import supportService from '../../services/supportService.js';
import staffService from '../../services/staffService.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import useToast from '../../hooks/useToast.js';
import useAuth from '../../hooks/useAuth.js';
import { jsPDF } from 'jspdf';

export const AdminSupportPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const ticketParam = searchParams.get('id');

  const { addToast } = useToast();
  const { user: currentUser } = useAuth();

  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'tickets', 'conversation'
  const [tickets, setTickets] = useState([]);
  const [staff, setStaff] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [stats, setStats] = useState({
    openTickets: 0,
    inProgress: 0,
    waitingForCustomer: 0,
    resolvedToday: 0,
    resolvedTotal: 0,
    closedTickets: 0,
    urgentTickets: 0,
    todayNewTickets: 0,
    recentConversations: []
  });

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [staffFilter, setStaffFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Conversation Page State
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [conversation, setConversation] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [replyAttachment, setReplyAttachment] = useState(null);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isConvLoading, setIsConvLoading] = useState(false);

  // File Preview Modal
  const [previewFile, setPreviewFile] = useState(null);

  const messagesEndRef = useRef(null);

  const categories = [
    'Order Issue',
    'Payment',
    'Delivery',
    'Product Availability',
    'Damaged Medicine',
    'Return / Replacement',
    'Account Issue',
    'Technical Support',
    'Other'
  ];

  const priorities = ['Low', 'Medium', 'High', 'Urgent'];

  const quickReplies = [
    'Thank you for contacting RR Medical Agency.',
    'Your request is under review.',
    'Replacement approved.',
    'Order dispatched successfully.',
    'Please upload payment proof.',
    'Your payment has been received.',
    'Medicine currently out of stock.',
    'We will update you shortly.'
  ];

  const fetchDashboardStats = async () => {
    try {
      const data = await supportService.getSupportStats();
      setStats(data);
    } catch (e) {
      console.error("Failed to load support stats", e);
    }
  };

  const fetchTicketsList = async () => {
    try {
      setIsLoading(true);
      const filters = {
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        assignedStaffId: staffFilter,
        startDate,
        endDate,
        search: searchQuery
      };
      const data = await supportService.getTickets(filters);
      setTickets(data);
    } catch (e) {
      addToast('Failed to retrieve support tickets', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStaffList = async () => {
    try {
      const data = await staffService.getAllStaff();
      setStaff(data);
    } catch (e) {
      console.error("Failed to fetch staff directory", e);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
    fetchStaffList();
  }, []);

  // Poll conversation updates
  useEffect(() => {
    let interval;
    if (activeTab === 'conversation' && selectedTicket) {
      interval = setInterval(async () => {
        try {
          const data = await supportService.getTicketById(selectedTicket.ticket_id);
          setConversation(data.messages);
          setTimeline(data.timeline);
        } catch (e) {
          console.error("Polled update error", e);
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [activeTab, selectedTicket]);

  // Handle URL deep link
  useEffect(() => {
    if (ticketParam) {
      const loadTicket = async () => {
        try {
          setIsConvLoading(true);
          setActiveTab('conversation');
          const data = await supportService.getTicketById(ticketParam);
          setSelectedTicket(data.ticket);
          setConversation(data.messages);
          setTimeline(data.timeline);
          scrollToBottom();
        } catch (e) {
          addToast('Could not access ticket from deep link', 'error');
        } finally {
          setIsConvLoading(false);
        }
      };
      loadTicket();
    }
  }, [ticketParam]);

  const handleOpenConversation = async (ticket) => {
    try {
      setIsConvLoading(true);
      setSelectedTicket(ticket);
      setActiveTab('conversation');
      setSearchParams({ id: ticket.ticket_number });

      const data = await supportService.getTicketById(ticket.ticket_id);
      setConversation(data.messages);
      setTimeline(data.timeline);
      scrollToBottom();
    } catch (e) {
      addToast('Failed to load conversation details', 'error');
    } finally {
      setIsConvLoading(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() && !replyAttachment) return;

    try {
      setIsSendingReply(true);
      const formData = new FormData();
      formData.append('ticketId', selectedTicket.ticket_id);
      formData.append('messageText', replyText);
      if (replyAttachment) {
        formData.append('attachment', replyAttachment);
      }

      await supportService.addMessage(formData);
      setReplyText('');
      setReplyAttachment(null);

      // Refresh
      const data = await supportService.getTicketById(selectedTicket.ticket_id);
      setConversation(data.messages);
      setTimeline(data.timeline);
      
      // Update local state ticket status to reflect Waiting for Customer
      setSelectedTicket(data.ticket);
      scrollToBottom();
    } catch (e) {
      addToast('Failed to post message reply', 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleStatusChange = async (ticketId, newStatus) => {
    try {
      await supportService.updateTicketStatus(ticketId, newStatus);
      addToast(`Status updated to ${newStatus}`, 'success');
      
      if (selectedTicket && selectedTicket.ticket_id === ticketId) {
        const data = await supportService.getTicketById(ticketId);
        setSelectedTicket(data.ticket);
        setTimeline(data.timeline);
      }
      fetchTicketsList();
      fetchDashboardStats();
    } catch (e) {
      addToast('Failed to change status', 'error');
    }
  };

  const handleAssignStaff = async (ticketId, staffId) => {
    try {
      await supportService.assignTicket(ticketId, staffId);
      addToast('Staff assigned successfully', 'success');
      
      if (selectedTicket && selectedTicket.ticket_id === ticketId) {
        const data = await supportService.getTicketById(ticketId);
        setSelectedTicket(data.ticket);
        setTimeline(data.timeline);
      }
      fetchTicketsList();
    } catch (e) {
      addToast('Failed to assign staff', 'error');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      addToast('Attachment must be less than 10MB', 'error');
      return;
    }

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      addToast('Allowed file formats: JPG, JPEG, PNG, PDF', 'error');
      return;
    }

    setReplyAttachment(file);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  useEffect(() => {
    if (activeTab === 'conversation') {
      scrollToBottom();
    }
  }, [conversation, activeTab]);

  const handleOpenPreview = (filePath) => {
    const fullUrl = `http://localhost:5000${filePath}`;
    const ext = filePath.split('.').pop().toLowerCase();
    const type = ext === 'pdf' ? 'pdf' : 'image';
    const name = filePath.split('/').pop();
    setPreviewFile({ url: fullUrl, type, name });
  };

  const handleExportCSV = async () => {
    try {
      const filters = {
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        assignedStaffId: staffFilter,
        startDate,
        endDate,
        search: searchQuery
      };
      const blob = await supportService.exportCSV(filters);
      
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `support_tickets_export_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      addToast('CSV export downloaded successfully', 'success');
    } catch (e) {
      addToast('Export failed', 'error');
    }
  };

  const handleExportPDF = () => {
    try {
      const doc = new jsPDF();
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(16);
      doc.text('RR Medical Agency - Customer Support Tickets Report', 14, 20);
      doc.setFontSize(10);
      doc.text(`Generated Date: ${new Date().toLocaleString()}`, 14, 28);
      
      let y = 38;
      
      // Draw simple header
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(14, y, 182, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('Helvetica', 'bold');
      doc.text('Ticket No', 16, y + 5);
      doc.text('Customer', 45, y + 5);
      doc.text('Subject', 90, y + 5);
      doc.text('Priority', 140, y + 5);
      doc.text('Status', 165, y + 5);
      
      y += 8;
      
      doc.setTextColor(50, 50, 50);
      doc.setFont('Helvetica', 'normal');
      
      tickets.forEach((t, i) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        
        // Alternate row fill
        if (i % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y, 182, 8, 'F');
        }
        
        doc.text(t.ticket_number, 16, y + 5);
        doc.text(t.business_name.substring(0, 20), 45, y + 5);
        doc.text(t.subject.substring(0, 22), 90, y + 5);
        doc.text(t.priority, 140, y + 5);
        doc.text(t.status, 165, y + 5);
        y += 8;
      });
      
      doc.save(`support_tickets_report_${Date.now()}.pdf`);
      addToast('PDF report downloaded successfully', 'success');
    } catch (e) {
      console.error(e);
      addToast('PDF generation failed', 'error');
    }
  };

  const getPriorityBadgeColor = (p) => {
    switch (p) {
      case 'Low': return '🟢';
      case 'Medium': return '🟡';
      case 'High': return '🟠';
      case 'Urgent': return '🔴';
      default: return '';
    }
  };

  const adminColumns = [
    {
      header: 'Ticket ID',
      accessor: 'ticket_number',
      cell: (row) => (
        <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">{row.ticket_number}</span>
      )
    },
    {
      header: 'Customer',
      accessor: 'business_name',
      cell: (row) => (
        <div>
          <p className="font-bold text-xs text-slate-800 dark:text-slate-100">{row.business_name}</p>
          <p className="text-[10px] text-slate-400 font-medium">Contact: {row.contact_person}</p>
        </div>
      )
    },
    {
      header: 'Subject',
      accessor: 'subject',
      cell: (row) => (
        <span className="font-semibold text-slate-700 dark:text-slate-200 block truncate max-w-[200px]" title={row.subject}>
          {row.subject}
        </span>
      )
    },
    {
      header: 'Category',
      accessor: 'category',
      cell: (row) => <span className="text-xs text-slate-500 font-medium">{row.category}</span>
    },
    {
      header: 'Priority',
      accessor: 'priority',
      cell: (row) => (
        <span className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-350">
          <span>{getPriorityBadgeColor(row.priority)}</span> {row.priority}
        </span>
      )
    },
    {
      header: 'Status',
      accessor: 'status',
      cell: (row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Assigned Staff',
      accessor: 'assigned_staff_name',
      cell: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-bold">{row.assigned_staff_name || 'Unassigned'}</span>
      )
    },
    {
      header: 'Action',
      cell: (row) => (
        <button
          onClick={() => handleOpenConversation(row)}
          className="flex items-center gap-1 px-3 py-1.5 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
        >
          <MessageSquare className="h-3.5 w-3.5" /> View Ticket
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6 animate-slideup text-slate-800 dark:text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-brand-blue" />
            Support Center
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Admin Helpdesk: Assign, respond to, resolve, and manage B2B customer support inquiries.
          </p>
        </div>

        <div className="flex gap-2">
          {activeTab !== 'dashboard' && (
            <button
              onClick={() => {
                setActiveTab('dashboard');
                setSearchParams({});
                fetchDashboardStats();
              }}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-350 transition-colors shadow-sm"
            >
              <ArrowLeft className="h-4 w-4" /> Support Dashboard
            </button>
          )}
          {activeTab === 'dashboard' && (
            <button
              onClick={() => {
                setActiveTab('tickets');
                fetchTicketsList();
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-bold rounded-xl transition-all shadow-md"
            >
              All Support Tickets
            </button>
          )}
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Support Dashboard Metrics Widget */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Open Tickets</span>
              <h3 className="text-xl font-bold text-blue-600">{stats.openTickets}</h3>
              <p className="text-[10px] text-slate-400 font-medium">Awaiting action</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">In Progress</span>
              <h3 className="text-xl font-bold text-amber-600">{stats.inProgress}</h3>
              <p className="text-[10px] text-slate-400 font-medium">Currently investigating</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Waiting for Client</span>
              <h3 className="text-xl font-bold text-purple-600">{stats.waitingForCustomer}</h3>
              <p className="text-[10px] text-slate-400 font-medium">Pending client input</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Resolved Today</span>
              <h3 className="text-xl font-bold text-emerald-600">{stats.resolvedToday}</h3>
              <p className="text-[10px] text-slate-400 font-medium">Solutions delivered today</p>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm col-span-2 md:col-span-1 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Closed Tickets</span>
              <h3 className="text-xl font-bold text-slate-500">{stats.closedTickets}</h3>
              <p className="text-[10px] text-slate-400 font-medium">Archived inquiries</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Urgent & Today Highlights */}
            <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-750 pb-2">Attention Required</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-2xl p-4 text-center">
                  <span className="text-[10px] font-bold text-red-500 uppercase tracking-wider block">Urgent Tickets</span>
                  <span className="text-2xl font-bold text-red-700 dark:text-red-400 block mt-1">{stats.urgentTickets}</span>
                </div>
                <div className="bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/30 rounded-2xl p-4 text-center">
                  <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider block">Today's New</span>
                  <span className="text-2xl font-bold text-indigo-700 dark:text-indigo-400 block mt-1">{stats.todayNewTickets}</span>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  onClick={() => {
                    setPriorityFilter('Urgent');
                    setStatusFilter('');
                    setActiveTab('tickets');
                    fetchTicketsList();
                  }}
                  className="w-full py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold rounded-xl text-slate-700 dark:text-slate-350 transition-colors"
                >
                  View All Urgent Tickets
                </button>
                <button
                  onClick={() => {
                    setStartDate(new Date().toISOString().split('T')[0]);
                    setEndDate(new Date().toISOString().split('T')[0]);
                    setActiveTab('tickets');
                    fetchTicketsList();
                  }}
                  className="w-full py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-xs font-bold rounded-xl text-slate-600 dark:text-slate-400 transition-colors"
                >
                  Filter Today's Inquiries
                </button>
              </div>
            </div>

            {/* Recent Active Conversations */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-750 pb-2">Recent active conversations</h3>
              
              <div className="divide-y divide-slate-100 dark:divide-slate-750">
                {stats.recentConversations && stats.recentConversations.length > 0 ? (
                  stats.recentConversations.map((conv, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => handleOpenConversation(conv)}
                      className="py-3 flex items-start justify-between gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl px-2 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-100">{conv.business_name}</span>
                          <span className="text-[9px] font-mono text-slate-400">{conv.ticket_number}</span>
                        </div>
                        <p className="text-xs text-slate-500 truncate">{conv.last_message_text || conv.subject}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">
                          {new Date(conv.last_message_time || conv.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <StatusBadge status={conv.status} />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-xs text-slate-400 py-8">No recent active support conversations.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'tickets' && (
        <div className="space-y-4 animate-slideup">
          {/* Advanced Search & Filters Console */}
          <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-750 pb-2">Filter support tickets</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Search text</label>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ticket no., customer, subject..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                >
                  <option value="">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Waiting for Customer">Waiting for Customer</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Priority</label>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                >
                  <option value="">All Priorities</option>
                  {priorities.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Category</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                >
                  <option value="">All Categories</option>
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Assigned Agent</label>
                <select
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                >
                  <option value="">All Agents</option>
                  {staff.map(s => <option key={s.staff_id} value={s.staff_id}>{s.staff_name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Created Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Created End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs focus:border-brand-blue focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-between items-center border-t border-slate-100 dark:border-slate-750 pt-4 mt-2">
              <div className="flex gap-2">
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1 px-3 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
                <button
                  onClick={handleExportPDF}
                  className="flex items-center gap-1 px-3 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" /> Export PDF
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('');
                    setPriorityFilter('');
                    setCategoryFilter('');
                    setStaffFilter('');
                    setStartDate('');
                    setEndDate('');
                    fetchTicketsList();
                  }}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-500 transition-colors"
                >
                  Reset
                </button>
                <button
                  onClick={fetchTicketsList}
                  className="flex items-center gap-1 px-4 py-2 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-bold rounded-xl shadow-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Apply Filters
                </button>
              </div>
            </div>
          </div>

          <DataTable
            columns={adminColumns}
            data={tickets}
            isLoading={isLoading}
            emptyMessage="No tickets found matching current query filters."
          />
        </div>
      )}

      {activeTab === 'conversation' && selectedTicket && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start animate-slideup">
          {/* Chat Pane Column */}
          <div className="lg:col-span-3 flex flex-col bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-md h-[70vh] relative">
            
            {/* Chat Pane Header */}
            <div className="bg-brand-navy text-white px-5 py-3.5 flex items-center justify-between flex-shrink-0 z-10">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => {
                    setActiveTab('tickets');
                    setSearchParams({});
                    fetchTicketsList();
                  }}
                  className="rounded-lg p-1 text-slate-300 hover:text-white hover:bg-slate-750 transition-colors"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate max-w-[280px] leading-tight">
                    {selectedTicket.subject}
                  </h3>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="text-[10px] text-brand-accent font-bold tracking-wider uppercase font-mono">{selectedTicket.ticket_number}</span>
                    <span className="text-[9px] text-slate-350 bg-slate-750 border border-slate-700 px-1.5 py-0.5 rounded font-semibold">{selectedTicket.category}</span>
                    <span className="text-[9px] text-slate-350 bg-slate-750 border border-slate-700 px-1.5 py-0.5 rounded font-semibold">Priority: {selectedTicket.priority}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge status={selectedTicket.status} />
              </div>
            </div>

            {/* Chat Pane Messages scroll list */}
            <div className="flex-1 p-5 overflow-y-auto space-y-4">
              {isConvLoading ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-xs font-semibold text-slate-400">Loading conversation thread...</p>
                </div>
              ) : conversation.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-12">No messages registered.</div>
              ) : (
                conversation.map((msg, idx) => {
                  const isOwn = msg.sender_type === 'ADMIN';
                  return (
                    <div 
                      key={idx} 
                      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                    >
                      <div className="max-w-[85%] sm:max-w-[70%] space-y-0.5">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                          {msg.sender_name} • {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>

                        <div className={`p-4 rounded-2xl shadow-sm text-sm font-semibold leading-relaxed border ${
                          isOwn
                            ? 'bg-blue-50 border-blue-150 text-blue-950 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 rounded-tr-none'
                            : 'bg-white border-slate-200 text-slate-800 dark:bg-slate-850 dark:border-slate-800 dark:text-slate-100 rounded-tl-none'
                        }`}>
                          <p className="whitespace-pre-line">{msg.message_text}</p>
                          
                          {/* File Preview block */}
                          {msg.attachment_path && (
                            <div className="mt-3 pt-2.5 border-t border-dashed border-slate-300/40 flex items-center justify-between gap-3 text-xs">
                              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium truncate max-w-[180px]">
                                <FileText className="h-4 w-4 text-brand-blue shrink-0" />
                                {msg.attachment_path.split('/').pop()}
                              </span>
                              <div className="flex gap-2 shrink-0">
                                <button 
                                  onClick={() => handleOpenPreview(msg.attachment_path)}
                                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-750 text-brand-blue rounded"
                                  title="Preview File"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <a 
                                  href={`http://localhost:5000${msg.attachment_path}`} 
                                  download 
                                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-500 rounded"
                                  title="Download File"
                                >
                                  <Download className="h-4 w-4" />
                                </a>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Read receipts */}
                        {isOwn && (
                          <div className="flex justify-end pr-1 text-[10px] text-slate-400 font-bold items-center gap-0.5">
                            {msg.status === 'sent' && (
                              <span className="flex items-center gap-0.5">✓ Sent</span>
                            )}
                            {msg.status === 'delivered' && (
                              <span className="flex items-center gap-0.5 text-slate-500"><CheckCheck className="h-3 w-3" /> Delivered</span>
                            )}
                            {msg.status === 'read' && (
                              <span className="flex items-center gap-0.5 text-blue-500"><CheckCheck className="h-3 w-3" /> Read</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick replies shelf */}
            {selectedTicket.status !== 'Closed' && (
              <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 overflow-x-auto flex gap-2 whitespace-nowrap scrollbar-none flex-shrink-0 z-10">
                {quickReplies.map((qr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReplyText(qr)}
                    className="px-3 py-1 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-full text-[10px] font-bold text-slate-600 dark:text-slate-350 transition-colors"
                  >
                    {qr}
                  </button>
                ))}
              </div>
            )}

            {/* Chat Reply Area */}
            {selectedTicket.status !== 'Closed' ? (
              <form onSubmit={handleSendReply} className="p-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 flex flex-col gap-2 flex-shrink-0 z-10">
                {replyAttachment && (
                  <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-between text-xs text-slate-650">
                    <span className="flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-slate-500" />
                      {replyAttachment.name}
                    </span>
                    <button type="button" onClick={() => setReplyAttachment(null)} className="text-rose-500 hover:text-rose-700">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <label className="p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 cursor-pointer transition-colors shrink-0">
                    <Paperclip className="h-5 w-5" />
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    required={!replyAttachment}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type response details..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSendingReply}
                    className="p-2.5 rounded-xl bg-brand-blue hover:bg-brand-blue-hover text-white transition-all transform hover:scale-105 shrink-0 shadow-md animate-fadein"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-850 text-center text-xs font-semibold text-slate-400 flex-shrink-0">
                This support ticket has been closed. Reopen it to resume conversation.
              </div>
            )}
          </div>

          {/* Ticket Information & Timeline Actions sidebar */}
          <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm space-y-6">
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-750 pb-2 mb-3">Admin Desk Actions</h3>
              
              <div className="space-y-4">
                {/* Status selector */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-450 uppercase mb-1">Set Ticket Status</label>
                  <select
                    value={selectedTicket.status}
                    onChange={(e) => handleStatusChange(selectedTicket.ticket_id, e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-2 py-2 text-xs focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Waiting for Customer">Waiting for Customer</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                {/* Staff assignment dropdown */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-450 uppercase mb-1">Assign Ticket Agent</label>
                  <select
                    value={selectedTicket.assigned_staff_id || ''}
                    onChange={(e) => handleAssignStaff(selectedTicket.ticket_id, e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-2 py-2 text-xs focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                  >
                    <option value="">Select Agent to Assign</option>
                    {staff.map(s => (
                      <option key={s.staff_id} value={s.staff_id}>
                        {s.staff_name} ({s.staff_role.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quick Resolve/Reopen button */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-750 flex gap-2">
                  {selectedTicket.status !== 'Resolved' && selectedTicket.status !== 'Closed' ? (
                    <button
                      onClick={() => handleStatusChange(selectedTicket.ticket_id, 'Resolved')}
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow"
                    >
                      Resolve Ticket
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStatusChange(selectedTicket.ticket_id, 'Open')}
                      className="w-full py-2 bg-indigo-650 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow"
                    >
                      Reopen Ticket
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Customer info */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-750 pb-2 mb-3">Customer Profile</h3>
              <div className="space-y-2 text-xs font-medium">
                <p className="font-bold text-slate-800 dark:text-slate-200">{selectedTicket.business_name}</p>
                <p className="text-slate-400">Contact: {selectedTicket.contact_person}</p>
                <p className="text-slate-400 select-all">{selectedTicket.customer_email}</p>
              </div>
            </div>

            {/* Timeline */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-750 pb-2 mb-3">Activity Timeline</h3>
              <div className="relative pl-4 border-l border-slate-200 dark:border-slate-700 space-y-4.5">
                {timeline.map((event, idx) => (
                  <div key={idx} className="relative text-xs">
                    <div className="absolute -left-[20px] top-1 h-2.5 w-2.5 rounded-full bg-brand-blue ring-4 ring-white dark:ring-slate-850" />
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide">
                      {new Date(event.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(event.created_at).toLocaleDateString()}
                    </p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{event.event_description}</p>
                    <p className="text-[10px] text-slate-450 italic">By {event.created_by_name}</p>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 bg-black/75 z-55 flex items-center justify-center p-4">
          <div className="relative bg-white dark:bg-slate-900 max-w-4xl w-full rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white border-b border-slate-800">
              <h4 className="text-sm font-bold truncate max-w-[300px]">{previewFile.name}</h4>
              <button 
                onClick={() => setPreviewFile(null)}
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 bg-slate-950 p-6 flex items-center justify-center overflow-auto">
              {previewFile.type === 'pdf' ? (
                <iframe
                  src={previewFile.url}
                  title="PDF Preview"
                  className="w-full h-[65vh] border-0"
                />
              ) : (
                <img
                  src={previewFile.url}
                  alt="Preview Attachment"
                  className="max-h-[60vh] max-w-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSupportPage;
