import React, { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, X, Calendar, User, Layers, ShieldAlert, Award } from 'lucide-react';
import activityLogService from '../../services/activityLogService.js';
import DataTable from '../../components/ui/DataTable.jsx';
import Card from '../../components/ui/Card.jsx';
import { formatDate } from '../../utils/formatDate.js';

export const ActivityLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters State
  const [filters, setFilters] = useState({
    search: '',
    module: '',
    role: '',
    action: '',
    user: '',
    startDate: '',
    endDate: '',
    sortBy: 'newest'
  });

  const fetchLogs = async () => {
    try {
      setIsLoading(true);
      setError('');
      // Clean empty string filters
      const cleanFilters = {};
      Object.keys(filters).forEach(key => {
        if (filters[key] !== '') {
          cleanFilters[key] = filters[key];
        }
      });
      const data = await activityLogService.getLogs(cleanFilters);
      setLogs(data);
    } catch (e) {
      console.error("Failed to load activity logs", e);
      setError(e.response?.data?.message || 'Failed to retrieve activity logs. Please verify permissions.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [filters.module, filters.role, filters.action, filters.sortBy, filters.startDate, filters.endDate]);

  const handleResetFilters = () => {
    setFilters({
      search: '',
      module: '',
      role: '',
      action: '',
      user: '',
      startDate: '',
      endDate: '',
      sortBy: 'newest'
    });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLogs();
  };

  const columns = [
    {
      header: 'Log ID',
      accessor: 'log_id',
      cell: (row) => <span className="font-mono text-xs text-slate-500 font-bold">#AUD-{row.log_id}</span>
    },
    {
      header: 'Timestamp',
      accessor: 'created_at',
      cell: (row) => <span className="text-xs text-slate-600 font-medium">{formatDate(row.created_at)}</span>
    },
    {
      header: 'User',
      accessor: 'user_name',
      cell: (row) => (
        <div>
          <span className="font-semibold text-slate-800 block text-xs">{row.user_name || 'Anonymous'}</span>
          {row.user_id && <span className="text-[10px] text-slate-400 font-mono">ID: {row.user_id}</span>}
        </div>
      )
    },
    {
      header: 'Role',
      accessor: 'role',
      cell: (row) => {
        let style = 'bg-[#F3F4F6] text-[#4B5563]'; // default gray badge style
        if (row.role === 'SUPER_ADMIN') {
          style = 'bg-[#FEE2E2] text-[#DC2626]';
        } else if (row.role === 'ADMIN') {
          style = 'bg-[#DBEAFE] text-[#2563EB]';
        } else if (row.role === 'USER') {
          style = 'bg-[#DCFCE7] text-[#15803D]';
        }
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${style}`}>
            {row.role || 'GUEST'}
          </span>
        );
      }
    },
    {
      header: 'Module',
      accessor: 'module',
      cell: (row) => (
        <span className="inline-flex items-center gap-1 text-slate-600 font-semibold text-xs bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
          <Layers className="h-3 w-3 text-slate-400" />
          {row.module}
        </span>
      )
    },
    {
      header: 'Action',
      accessor: 'action',
      cell: (row) => (
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
          ['Login', 'Approve', 'Approve Order', 'Deliver Order', 'Activate'].includes(row.action) ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
          ['Logout', 'Deactivate', 'Reject', 'Delete'].includes(row.action) ? 'bg-danger/10 text-danger border border-danger/20' :
          'bg-amber-50 text-amber-800 border border-amber-200'
        }`}>
          {row.action}
        </span>
      )
    },
    {
      header: 'Description',
      accessor: 'description',
      cell: (row) => (
        <div className="max-w-xs xl:max-w-md">
          <p className="text-xs text-slate-600 font-medium break-words leading-relaxed">{row.description}</p>
          {row.reference_id && (
            <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">Reference ID: {row.reference_id}</span>
          )}
        </div>
      )
    },
    {
      header: 'IP Address',
      accessor: 'ip_address',
      cell: (row) => <span className="font-mono text-[10px] text-slate-500">{row.ip_address || 'N/A'}</span>
    }
  ];

  // List of unique values for select filters
  const modules = ['Authentication', 'Customer', 'Staff', 'Orders', 'Inventory', 'Delivery', 'Discount'];
  const roles = ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS_MANAGER', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'DELIVERY_MANAGER', 'USER'];
  const actions = [
    'Login', 'Logout', 'Create', 'Update', 'Delete', 'Approve', 'Reject', 
    'Activate', 'Deactivate', 'Assign Role', 'Reset Password', 'Apply Discount', 
    'Approve Order', 'Dispatch Order', 'Deliver Order', 'Medicine Added', 
    'Medicine Updated', 'Stock Updated'
  ];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
            Enterprise Activity Log
          </h1>
          <p className="text-xs text-slate-500">
            Immutable system audit logs. Track platform requests, B2B updates, inventory changes, and administrative actions.
          </p>
        </div>
        <button
          onClick={fetchLogs}
          disabled={isLoading}
          className="self-start flex items-center gap-1.5 bg-white border border-slate-200 hover:border-slate-300 shadow-sm rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <Card className="bg-danger/10 border-danger/30 text-danger p-4 text-xs font-medium flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          {error}
        </Card>
      )}

      {/* Filter Card */}
      <Card className="bg-white border border-slate-200 p-5 space-y-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search text input */}
          <div className="md:col-span-2">
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Search Description / Name</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search audit keywords or logs..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent focus:border-brand-accent bg-slate-50"
              />
              <button
                type="submit"
                className="bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold rounded-lg px-4 py-2 text-xs transition-colors"
              >
                Find
              </button>
            </div>
          </div>

          {/* User Search Input */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Filter by User</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={filters.user}
                onChange={(e) => setFilters({ ...filters, user: e.target.value })}
                placeholder="Name or User ID..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent focus:border-brand-accent bg-slate-50"
              />
              <button
                type="button"
                onClick={fetchLogs}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg px-3 py-2 text-xs border border-slate-200 transition-colors"
              >
                Go
              </button>
            </div>
          </div>

          {/* Sort By option */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Sort Direction</label>
            <select
              value={filters.sortBy}
              onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 border-t border-slate-100 pt-4">
          {/* Module filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Module</label>
            <select
              value={filters.module}
              onChange={(e) => setFilters({ ...filters, module: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            >
              <option value="">All Modules</option>
              {modules.map(mod => (
                <option key={mod} value={mod}>{mod}</option>
              ))}
            </select>
          </div>

          {/* Action filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Action Type</label>
            <select
              value={filters.action}
              onChange={(e) => setFilters({ ...filters, action: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            >
              <option value="">All Actions</option>
              {actions.map(act => (
                <option key={act} value={act}>{act}</option>
              ))}
            </select>
          </div>

          {/* Role filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">User Role</label>
            <select
              value={filters.role}
              onChange={(e) => setFilters({ ...filters, role: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            >
              <option value="">All Roles</option>
              {roles.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Start Date filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Start Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-600"
            />
          </div>

          {/* End Date filter */}
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-600"
              />
            </div>
            {(filters.module || filters.role || filters.action || filters.search || filters.user || filters.startDate || filters.endDate) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 p-2 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors"
                title="Clear Filters"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Audit Logs Table */}
      <DataTable
        columns={columns}
        data={logs}
        isLoading={isLoading}
        emptyMessage="No activity logs match the selected filter parameters."
      />
    </div>
  );
};

export default ActivityLogsPage;
