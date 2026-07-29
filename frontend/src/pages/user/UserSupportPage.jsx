import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  MessageSquare, 
  Plus, 
  Send, 
  Paperclip, 
  ArrowLeft, 
  X, 
  FileText, 
  Download, 
  Eye,
  Check,
  CheckCheck,
  Calendar,
  AlertCircle,
  HelpCircle,
  FileCheck
} from 'lucide-react';
import supportService from '../../services/supportService.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import useToast from '../../hooks/useToast.js';
import useAuth from '../../hooks/useAuth.js';

export const UserSupportPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const ticketParam = searchParams.get('id');

  const { addToast } = useToast();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('list'); // 'list', 'new', 'conversation'
  const [tickets, setTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // New Ticket State
  const [newTicket, setNewTicket] = useState({
    subject: '',
    category: 'Order Issue',
    priority: 'Low',
    message: ''
  });
  const [attachment, setAttachment] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Conversation State
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [conversation, setConversation] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [replyMessage, setReplyMessage] = useState('');
  const [replyAttachment, setReplyAttachment] = useState(null);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isConvLoading, setIsConvLoading] = useState(false);

  // Preview Modal
  const [previewFile, setPreviewFile] = useState(null); // { url, type, name }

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

  const fetchTickets = async () => {
    try {
      setIsLoading(true);
      const data = await supportService.getTickets();
      setTickets(data);
    } catch (e) {
      addToast('Failed to load tickets', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  // Poll for message updates when inside conversation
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

  // Load ticket if URL param is set
  useEffect(() => {
    if (ticketParam && tickets.length > 0) {
      const found = tickets.find(t => t.ticket_number === ticketParam || String(t.ticket_id) === ticketParam);
      if (found) {
        handleViewConversation(found);
      }
    }
  }, [ticketParam, tickets]);

  const handleFileChange = (e, isReply = false) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      addToast('File size must be less than 10MB', 'error');
      return;
    }

    // Validate format
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      addToast('Invalid file format. Only JPG, PNG, and PDF are supported.', 'error');
      return;
    }

    if (isReply) {
      setReplyAttachment(file);
    } else {
      setAttachment(file);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!newTicket.subject.trim() || !newTicket.message.trim()) {
      addToast('Please fill in subject and initial description message', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append('subject', newTicket.subject);
      formData.append('category', newTicket.category);
      formData.append('priority', newTicket.priority);
      formData.append('message', newTicket.message);
      if (attachment) {
        formData.append('attachment', attachment);
      }

      await supportService.createTicket(formData);
      addToast('Support ticket submitted successfully', 'success');
      
      // Reset form and return
      setNewTicket({ subject: '', category: 'Order Issue', priority: 'Low', message: '' });
      setAttachment(null);
      setActiveTab('list');
      fetchTickets();
    } catch (error) {
      addToast(error.response?.data?.message || 'Failed to submit ticket', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewConversation = async (ticket) => {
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
    if (!replyMessage.trim() && !replyAttachment) return;

    try {
      setIsSendingReply(true);
      const formData = new FormData();
      formData.append('ticketId', selectedTicket.ticket_id);
      formData.append('messageText', replyMessage);
      if (replyAttachment) {
        formData.append('attachment', replyAttachment);
      }

      const res = await supportService.addMessage(formData);
      setReplyMessage('');
      setReplyAttachment(null);

      // Refresh conversation
      const data = await supportService.getTicketById(selectedTicket.ticket_id);
      setConversation(data.messages);
      setTimeline(data.timeline);
      
      // Update selected ticket status locally
      setSelectedTicket({ ...selectedTicket, status: res.nextStatus });

      scrollToBottom();
    } catch (e) {
      addToast('Failed to send reply', 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleCloseTicket = async (ticketId) => {
    if (!window.confirm('Are you sure you want to close this ticket?')) return;
    try {
      await supportService.updateTicketStatus(ticketId, 'Closed');
      addToast('Ticket closed successfully', 'success');
      
      if (selectedTicket && selectedTicket.ticket_id === ticketId) {
        const data = await supportService.getTicketById(ticketId);
        setSelectedTicket(data.ticket);
        setTimeline(data.timeline);
      }
      fetchTickets();
    } catch (e) {
      addToast('Failed to close ticket', 'error');
    }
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

  const getPriorityDotColor = (priority) => {
    switch (priority) {
      case 'Low': return '🟢';
      case 'Medium': return '🟡';
      case 'High': return '🟠';
      case 'Urgent': return '🔴';
      default: return '';
    }
  };

  const filteredTickets = tickets.filter(t => {
    const matchesSearch = 
      t.ticket_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.subject.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter ? t.status === statusFilter : true;
    return matchesSearch && matchesStatus;
  });

  const columns = [
    {
      header: 'Ticket Number',
      accessor: 'ticket_number',
      cell: (row) => (
        <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">{row.ticket_number}</span>
      )
    },
    {
      header: 'Subject',
      accessor: 'subject',
      cell: (row) => (
        <span className="font-semibold text-slate-700 dark:text-slate-200 block truncate max-w-[200px]">{row.subject}</span>
      )
    },
    {
      header: 'Category',
      accessor: 'category',
      cell: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{row.category}</span>
      )
    },
    {
      header: 'Priority',
      accessor: 'priority',
      cell: (row) => (
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-350">
          <span>{getPriorityDotColor(row.priority)}</span>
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
      header: 'Last Updated',
      accessor: 'updated_at',
      cell: (row) => (
        <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
          {new Date(row.updated_at).toLocaleDateString()} {new Date(row.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      )
    },
    {
      header: 'Action',
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleViewConversation(row)}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" /> View Chat
          </button>
          {row.status !== 'Closed' && (
            <button
              onClick={() => handleCloseTicket(row.ticket_id)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors"
            >
              Close
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6 animate-slideup text-slate-800 dark:text-slate-100">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-brand-blue" />
            Support Center
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Open direct inquiries, resolve delivery and billing disputes, or message our operations team.
          </p>
        </div>
        {activeTab === 'list' && (
          <button
            onClick={() => {
              setActiveTab('new');
              setSearchParams({});
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-brand-blue hover:bg-brand-blue-hover text-white text-xs font-bold rounded-xl shadow-md transition-all transform hover:scale-102"
          >
            <Plus className="h-4 w-4" /> Create Support Ticket
          </button>
        )}
        {activeTab !== 'list' && (
          <button
            onClick={() => {
              setActiveTab('list');
              setSearchParams({});
              fetchTickets();
            }}
            className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to My Tickets
          </button>
        )}
      </div>

      {/* Main content tabs */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {/* Support Stats Widget for Customer */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600">
                <HelpCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Open Tickets</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  {tickets.filter(t => t.status === 'Open' || t.status === 'In Progress').length}
                </h3>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center text-purple-600">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Waiting for Reply</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  {tickets.filter(t => t.status === 'Waiting for Customer').length}
                </h3>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
                <FileCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Resolved Tickets</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  {tickets.filter(t => t.status === 'Resolved' || t.status === 'Closed').length}
                </h3>
              </div>
            </div>
          </div>

          {/* Search bar & Filter */}
          <div className="flex flex-col sm:flex-row gap-4 bg-white dark:bg-slate-850 p-4 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search tickets by ticket number or subject..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>
            <div className="w-full sm:w-48">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold focus:border-brand-blue focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Waiting for Customer">Waiting for Customer</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          {/* Ticket Listing */}
          <DataTable
            columns={columns}
            data={filteredTickets}
            isLoading={isLoading}
            emptyMessage="No support tickets registered."
          />
        </div>
      )}

      {activeTab === 'new' && (
        <div className="max-w-2xl mx-auto bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-md p-6 animate-slideup">
          <h2 className="text-lg font-bold border-b border-slate-100 dark:border-slate-750 pb-3 mb-5">Create New Support Inquiry</h2>
          
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Subject</label>
              <input
                type="text"
                required
                value={newTicket.subject}
                onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                placeholder="Brief summary of the issue (e.g. Broken seal on Batch 24)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Category</label>
                <select
                  value={newTicket.category}
                  onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                >
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Priority</label>
                <select
                  value={newTicket.priority}
                  onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm focus:border-brand-blue focus:outline-none bg-white dark:bg-slate-900"
                >
                  {priorities.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Detailed Message</label>
              <textarea
                rows={5}
                required
                value={newTicket.message}
                onChange={(e) => setNewTicket({ ...newTicket, message: e.target.value })}
                placeholder="Explain the issue in detail, referencing order numbers, billing IDs, or batch numbers..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Attach File (JPG, PNG, PDF - Max 10MB)</label>
              <div className="flex items-center gap-3 mt-1.5">
                <label className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 cursor-pointer transition-colors">
                  <Paperclip className="h-3.5 w-3.5" /> Select File
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => handleFileChange(e)}
                    className="hidden"
                  />
                </label>
                {attachment && (
                  <span className="text-xs text-slate-500 dark:text-slate-350 font-medium bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg flex items-center gap-2">
                    <FileText className="h-3.5 w-3.5 text-slate-500" />
                    <span className="truncate max-w-[150px]">{attachment.name}</span>
                    <button type="button" onClick={() => setAttachment(null)} className="text-rose-500 hover:text-rose-700 font-bold">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </div>
            </div>

            <div className="flex gap-4 border-t border-slate-100 dark:border-slate-750 pt-4 mt-6">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-bold rounded-xl shadow-md transition-all disabled:bg-slate-300"
              >
                {isSubmitting ? 'Submitting Ticket...' : 'Submit Ticket'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className="w-28 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'conversation' && selectedTicket && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Main conversation column (WhatsApp layout) */}
          <div className="lg:col-span-3 flex flex-col bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-md h-[70vh] relative">
            {/* Conversation Header */}
            <div className="bg-brand-navy text-white px-5 py-3.5 flex items-center justify-between flex-shrink-0 z-10">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => {
                    setActiveTab('list');
                    setSearchParams({});
                    fetchTickets();
                  }}
                  className="rounded-lg p-1 text-slate-300 hover:text-white hover:bg-slate-750 transition-colors lg:hidden"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate max-w-[300px] leading-tight">
                    {selectedTicket.subject}
                  </h3>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-[10px] text-brand-accent font-bold tracking-wider uppercase font-mono">{selectedTicket.ticket_number}</span>
                    <span className="text-[9px] text-slate-300 bg-slate-750/70 border border-slate-700 px-1.5 py-0.5 rounded font-semibold">{selectedTicket.category}</span>
                    <span className="text-[9px] text-slate-300 bg-slate-750/70 border border-slate-700 px-1.5 py-0.5 rounded font-semibold">Priority: {selectedTicket.priority}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge status={selectedTicket.status} />
                {selectedTicket.status !== 'Closed' && (
                  <button
                    onClick={() => handleCloseTicket(selectedTicket.ticket_id)}
                    className="text-xs bg-rose-600/30 border border-rose-500/50 hover:bg-rose-600/50 px-2.5 py-1 rounded-lg font-bold text-rose-200 transition-colors"
                  >
                    Close Ticket
                  </button>
                )}
              </div>
            </div>

            {/* Conversation Messages Box */}
            <div className="flex-1 p-5 overflow-y-auto space-y-4">
              {isConvLoading ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-xs font-semibold text-slate-400">Loading conversation thread...</p>
                </div>
              ) : conversation.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-12">No messages in this conversation.</div>
              ) : (
                conversation.map((msg, idx) => {
                  const isOwn = msg.sender_type === 'CUSTOMER';
                  return (
                    <div 
                      key={idx} 
                      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                    >
                      <div className="max-w-[85%] sm:max-w-[70%] space-y-0.5">
                        {/* Sender Label */}
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                          {msg.sender_name} • {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        
                        {/* Message Bubble */}
                        <div className={`p-4 rounded-2xl shadow-sm text-sm font-semibold leading-relaxed border ${
                          isOwn 
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-950 dark:bg-emerald-950/20 dark:border-emerald-900/35 dark:text-emerald-350 rounded-tr-none' 
                            : 'bg-white border-slate-200 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 rounded-tl-none'
                        }`}>
                          <p className="whitespace-pre-line">{msg.message_text}</p>
                          
                          {/* File attachment preview */}
                          {msg.attachment_path && (
                            <div className="mt-3 pt-2.5 border-t border-dashed border-slate-300/40 flex items-center justify-between gap-3 text-xs">
                              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium truncate max-w-[180px]">
                                <FileText className="h-4 w-4 text-brand-blue shrink-0" />
                                {msg.attachment_path.split('/').pop()}
                              </span>
                              <div className="flex gap-2 shrink-0">
                                <button 
                                  onClick={() => handleOpenPreview(msg.attachment_path)}
                                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-brand-blue rounded"
                                  title="Preview File"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <a 
                                  href={`http://localhost:5000${msg.attachment_path}`} 
                                  download 
                                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 rounded"
                                  title="Download File"
                                >
                                  <Download className="h-4 w-4" />
                                </a>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Read status checkmarks (for customer messages) */}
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

            {/* Bottom Message Input Box */}
            {selectedTicket.status !== 'Closed' ? (
              <form onSubmit={handleSendReply} className="p-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 flex flex-col gap-2 flex-shrink-0 z-10">
                {replyAttachment && (
                  <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-between text-xs text-slate-600 dark:text-slate-350">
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
                      onChange={(e) => handleFileChange(e, true)}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    required={!replyAttachment}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Type your message reply..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm focus:border-brand-blue focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSendingReply}
                    className="p-2.5 rounded-xl bg-brand-blue hover:bg-brand-blue-hover text-white transition-all transform hover:scale-105 shrink-0 shadow-md"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-4 bg-slate-100 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-850 text-center text-xs font-semibold text-slate-400 flex-shrink-0">
                This support ticket has been closed. If you require further assistance regarding this issue, post a reply to reopen the ticket.
              </div>
            )}
          </div>

          {/* Sidebar Timeline column */}
          <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm space-y-5">
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Ticket Information</h3>
              <div className="space-y-3.5 text-xs font-medium border-b border-slate-100 dark:border-slate-750 pb-4 mb-4">
                <div className="flex justify-between">
                  <span className="text-slate-400">Assigned Agent</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-350">{selectedTicket.assigned_staff_name || 'System Auto-Assign'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Created Date</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-350">
                    {new Date(selectedTicket.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Last Action</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-350">
                    {new Date(selectedTicket.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Activity Timeline</h3>
              <div className="relative pl-4 border-l border-slate-200 dark:border-slate-700 space-y-5">
                {timeline.map((event, idx) => (
                  <div key={idx} className="relative text-xs">
                    {/* Circle marker */}
                    <div className="absolute -left-[20px] top-1 h-2.5 w-2.5 rounded-full bg-brand-blue ring-4 ring-white dark:ring-slate-850" />
                    
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">
                      {new Date(event.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {new Date(event.created_at).toLocaleDateString()}
                    </p>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{event.event_description}</p>
                    <p className="text-[10px] text-slate-400 italic">By {event.created_by_name}</p>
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

export default UserSupportPage;
