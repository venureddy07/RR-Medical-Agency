import React, { useEffect, useState, useContext } from 'react';
import { Plus, Trash2, Mail, ShieldAlert, Sparkles, UserPlus, Ban, Eye, Edit2, Key, Check, X, ShieldCheck } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import staffService from '../../services/staffService.js';
import useToast from '../../hooks/useToast.js';
import { formatDate } from '../../utils/formatDate.js';

export const StaffPage = () => {
  const { showToast } = useToast();
  const { user } = useContext(AuthContext);
  const [staff, setStaff] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // File refs for photo uploads
  const addFileRef = React.useRef(null);
  const editFileRef = React.useRef(null);

  const handleAddPhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Profile image must be less than 5 MB.', 'error');
      return;
    }

    const allowedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedFormats.includes(file.type)) {
      showToast('Supported formats: JPG, JPEG, PNG, WEBP, GIF.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setStaffForm(prev => ({ ...prev, profilePhoto: reader.result }));
      showToast('Photo uploaded.', 'info');
    };
    reader.readAsDataURL(file);
  };

  const handleEditPhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Profile image must be less than 5 MB.', 'error');
      return;
    }

    const allowedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedFormats.includes(file.type)) {
      showToast('Supported formats: JPG, JPEG, PNG, WEBP, GIF.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setEditForm(prev => ({ ...prev, profilePhoto: reader.result }));
      showToast('Photo uploaded.', 'info');
    };
    reader.readAsDataURL(file);
  };

  // Details & Edit modal state
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '', email: '', phone: '', address: '', department: '', profilePhoto: '', role: '', secondaryRole: '', status: '', staffId: '', staffSuffix: ''
  });
  const [isUpdating, setIsUpdating] = useState(false);

  // Password reset state
  const [resetOpen, setResetOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  // Add staff modal state
  const [addOpen, setAddOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: '', email: '', password: '', role: 'ORDER_MANAGER', secondaryRole: '', phone: '', staffId: '', staffSuffix: '', address: '', department: '', profilePhoto: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Deactivate dialog state
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivateStaffId, setDeactivateStaffId] = useState(null);
  const [deactivateLoading, setDeactivateLoading] = useState(false);

  // Permanent Delete dialog state
  const [permDeleteOpen, setPermDeleteOpen] = useState(false);
  const [permDeleteStaffId, setPermDeleteStaffId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchStaff = async () => {
    try {
      setIsLoading(true);
      const data = await staffService.getAll();
      setStaff(data);
    } catch (e) {
      console.error("Failed to load staff list", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const filteredStaff = React.useMemo(() => {
    if (!staff) return [];
    
    return staff.filter(row => {
      // 1. Search Query (Staff ID, Name, Department)
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const name = (row.staff_name || '').toLowerCase();
        const staffIdStr = (row.business_id || '').toLowerCase();
        const department = (row.department || '').toLowerCase();
        if (!name.includes(query) && !staffIdStr.includes(query) && !department.includes(query)) {
          return false;
        }
      }
      
      // 2. Department Filter
      if (deptFilter && row.department !== deptFilter) {
        return false;
      }
      
      // 3. Role Filter
      if (roleFilter && row.staff_role !== roleFilter && row.secondary_role !== roleFilter) {
        return false;
      }
      
      return true;
    });
  }, [staff, searchQuery, deptFilter, roleFilter]);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setFormError('');
    setIsSubmitting(true);

    try {
      const isRoleAdminOrSuper = staffForm.role === 'ADMIN' || staffForm.role === 'SUPER_ADMIN';
      const cleanSecRole = (isRoleAdminOrSuper || !staffForm.secondaryRole || ['None', 'NONE', 'null', ''].includes(staffForm.secondaryRole)) ? null : staffForm.secondaryRole;
      
      const activeRoles = [staffForm.role, cleanSecRole].filter(Boolean);
      
      if (activeRoles.length > 2) {
        throw new Error('Maximum of two roles allowed.');
      }
      if (new Set(activeRoles).size !== activeRoles.length) {
        throw new Error('Duplicate roles are not allowed.');
      }

      const isStaffRole = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(staffForm.role);
      const prefix = staffForm.role === 'ACCOUNTS_MANAGER' ? 'AM' :
                     staffForm.role === 'DELIVERY_MANAGER' ? 'DM' :
                     staffForm.role === 'INVENTORY_MANAGER' ? 'IM' :
                     staffForm.role === 'ORDER_MANAGER' ? 'OM' : '';
      const finalStaffId = isStaffRole ? `${prefix}${staffForm.staffSuffix || ''}` : undefined;

      const staffData = {
        staffName: staffForm.name,
        email: staffForm.email,
        password: staffForm.password,
        role: staffForm.role,
        secondaryRole: cleanSecRole,
        phone: staffForm.phone,
        staffId: finalStaffId,
        address: staffForm.address || undefined,
        department: staffForm.department || undefined,
        profilePhoto: staffForm.profilePhoto || undefined
      };

      await staffService.create(staffData);
      showToast('New B2B staff member recorded successfully!', 'success');

      setStaffForm({
        name: '',
        email: '',
        password: '',
        role: 'ORDER_MANAGER',
        secondaryRole: '',
        phone: '',
        staffId: '',
        staffSuffix: '',
        address: '',
        department: '',
        profilePhoto: ''
      });

      setAddOpen(false);
      fetchStaff();
    } catch (err) {
      console.error('Add staff failed', err);
      const msg = err.response?.data?.message || err.message || 'Failed to record staff member.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActivateStaff = async (id) => {
    try {
      await staffService.activate(id);
      showToast("Staff member activated successfully", "success");
      fetchStaff();
      if (selectedStaff && selectedStaff.staff_id === id) {
        setSelectedStaff({ ...selectedStaff, status: 'ACTIVE' });
      }
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to activate staff", "error");
    }
  };

  const handleDeactivateTrigger = (id) => {
    setDeactivateStaffId(id);
    setDeactivateOpen(true);
  };

  const handleDeactivateStaff = async () => {
    if (!deactivateStaffId) return;
    setDeactivateLoading(true);
    try {
      await staffService.deactivate(deactivateStaffId);
      showToast('Staff member status updated successfully.', 'success');
      setDeactivateOpen(false);
      fetchStaff();
      if (selectedStaff && selectedStaff.staff_id === deactivateStaffId) {
        setSelectedStaff({ ...selectedStaff, status: 'INACTIVE' });
      }
    } catch (e) {
      console.error("Failed to deactivate staff member", e);
      showToast(e.response?.data?.message || "Failed to deactivate staff member", 'error');
    } finally {
      setDeactivateLoading(false);
    }
  };

  const handlePermanentDeleteTrigger = (id) => {
    setPermDeleteStaffId(id);
    setPermDeleteOpen(true);
  };

  const handlePermanentDeleteStaff = async () => {
    if (!permDeleteStaffId) return;
    setDeleteLoading(true);
    try {
      await staffService.delete(permDeleteStaffId);
      showToast('Staff member permanently deleted.', 'success');
      setPermDeleteOpen(false);
      setSelectedStaff(null);
      setDetailsOpen(false);
      fetchStaff();
    } catch (e) {
      console.error("Failed to permanently delete staff member", e);
      showToast(e.response?.data?.message || "Failed to delete staff member", 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleStartEdit = () => {
    let suffix = '';
    if (selectedStaff.business_id) {
      const match = selectedStaff.business_id.match(/^(AM|DM|IM|OM)(\d+)$/);
      suffix = match ? match[2] : selectedStaff.business_id;
    }

    setEditForm({
      name: selectedStaff.staff_name,
      email: selectedStaff.email,
      phone: selectedStaff.phone,
      address: selectedStaff.address || '',
      department: selectedStaff.department || '',
      profilePhoto: selectedStaff.profile_photo || '',
      role: selectedStaff.staff_role,
      secondaryRole: selectedStaff.secondary_role || '',
      status: selectedStaff.status,
      staffId: selectedStaff.business_id,
      staffSuffix: suffix
    });
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      const isRoleAdminOrSuper = editForm.role === 'ADMIN' || editForm.role === 'SUPER_ADMIN';
      const cleanSecRole = (isRoleAdminOrSuper || !editForm.secondaryRole || ['None', 'NONE', 'null', ''].includes(editForm.secondaryRole)) ? null : editForm.secondaryRole;

      // Validate roles
      const activeRoles = [editForm.role, cleanSecRole].filter(Boolean);
      if (activeRoles.length > 2) {
        throw new Error('Maximum of two roles allowed.');
      }
      if (new Set(activeRoles).size !== activeRoles.length) {
        throw new Error('Duplicate roles are not allowed.');
      }

      const prefix = editForm.role === 'ACCOUNTS_MANAGER' ? 'AM' :
                     editForm.role === 'DELIVERY_MANAGER' ? 'DM' :
                     editForm.role === 'INVENTORY_MANAGER' ? 'IM' :
                     editForm.role === 'ORDER_MANAGER' ? 'OM' : '';
      const finalStaffId = allowedStaffRoles.includes(editForm.role)
        ? `${prefix}${editForm.staffSuffix || ''}`
        : undefined;

      const updateData = {
        staffName: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        address: editForm.address,
        department: editForm.department,
        profilePhoto: editForm.profilePhoto,
        role: editForm.role,
        secondaryRole: cleanSecRole,
        status: editForm.status,
        staffId: finalStaffId
      };

      const response = await staffService.update(selectedStaff.staff_id, updateData);
      showToast('Staff profile updated successfully.', 'success');
      
      // Update local state
      const updated = {
        ...selectedStaff,
        staff_name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        address: editForm.address,
        department: editForm.department,
        profile_photo: response.profilePhoto || null,
        staff_role: editForm.role,
        secondary_role: cleanSecRole,
        status: editForm.status,
        business_id: finalStaffId,
        updated_at: new Date().toISOString()
      };
      
      setSelectedStaff(updated);
      setIsEditing(false);
      fetchStaff();
    } catch (err) {
      console.error('Update staff failed', err);
      const msg = err.response?.data?.message || err.message || 'Failed to update staff profile.';
      showToast(msg, 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      return showToast('Password must be at least 8 characters long.', 'error');
    }
    setResetLoading(true);
    try {
      await staffService.resetPassword(selectedStaff.staff_id, newPassword);
      showToast('Staff password reset successfully.', 'success');
      setResetOpen(false);
      setNewPassword('');
    } catch (err) {
      console.error('Password reset failed', err);
      showToast(err.response?.data?.message || 'Failed to reset password.', 'error');
    } finally {
      setResetLoading(false);
    }
  };

  const handleToggleAdminAuthority = async (id, enable) => {
    try {
      const response = await staffService.toggleAdminAuthority(id, enable);
      showToast(response.message, 'success');
      fetchStaff();
      if (selectedStaff && selectedStaff.staff_id === id) {
        setSelectedStaff(prev => ({
          ...prev,
          admin_authority: response.admin_authority,
          delegated_by_name: response.delegated_by_name,
          delegated_at: response.delegated_at
        }));
      }
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to toggle Admin Authority.', 'error');
    }
  };

  const getStaffLevel = (role, adminAuthority) => {
    if (role === 'SUPER_ADMIN') return 4;
    if (role === 'ADMIN') return 3;
    if (adminAuthority === 1) return 2;
    if (['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(role)) return 1;
    return 0;
  };

  const canManageRow = (row) => {
    if (!user || !row) return false;
    const reqLevel = getStaffLevel(user.role, user.admin_authority);
    const targetLevel = getStaffLevel(row.staff_role, row.admin_authority);
    
    if (reqLevel === 4) return true; // SUPER_ADMIN can manage everyone
    return reqLevel > targetLevel;
  };

  const isReadOnlyStaff = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(user?.role);

  // Determine editing privileges based on hierarchy rules
  const canEdit = selectedStaff && !isReadOnlyStaff ? canManageRow(selectedStaff) : false;

  const columns = [
    { 
      header: 'Staff ID', 
      accessor: 'business_id', 
      cell: (row) => {
        const isStaff = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'].includes(row.staff_role);
        return <span className="font-bold font-mono text-slate-800">{isStaff ? row.business_id : 'N/A'}</span>;
      }
    },
    { header: 'Full Name', accessor: 'staff_name', cell: (row) => <span className="font-semibold text-slate-800">{row.staff_name}</span> },
    { 
      header: 'Roles', 
      accessor: 'staff_role', 
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-block bg-slate-100 px-2 py-0.5 rounded text-[10px] text-slate-600 font-bold uppercase">{row.staff_role.replace('_', ' ')}</span>
          {row.secondary_role && (
            <span className="inline-block bg-brand-blue/10 px-2 py-0.5 rounded text-[10px] text-brand-blue font-bold uppercase">{row.secondary_role.replace('_', ' ')}</span>
          )}
          {row.admin_authority === 1 && (
            <span className="inline-flex items-center gap-0.5 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[10px] text-blue-700 font-bold uppercase">
              🛡 Delegated Admin
            </span>
          )}
        </div>
      ) 
    },
    { header: 'Email Address', accessor: 'email', cell: (row) => <span className="font-mono text-xs text-slate-600">{row.email}</span> },
    { header: 'Phone', accessor: 'phone' },
    { header: 'Status', accessor: 'status', cell: (row) => <StatusBadge status={row.status} /> },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      cell: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSelectedStaff(row);
              setIsEditing(false);
              setDetailsOpen(true);
            }}
            className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-brand-blue"
            title="View Details"
          >
            <Eye className="h-4 w-4" />
          </button>
          
          {/* Status switches */}
          {!isReadOnlyStaff && canManageRow(row) && row.staff_role !== 'SUPER_ADMIN' && (
            row.status === 'ACTIVE' ? (
              <button
                onClick={() => handleDeactivateTrigger(row.staff_id)}
                disabled={row.user_id === user?.user_id}
                className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-amber-600 disabled:opacity-30"
                title="Deactivate Staff"
              >
                <Ban className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => handleActivateStaff(row.staff_id)}
                className="text-xs font-semibold px-2 py-1 bg-emerald-50 text-emerald-600 rounded hover:bg-emerald-100"
                title="Activate Staff"
              >
                Activate
              </button>
            )
          )}
              
          {/* Permanent delete */}
          {!isReadOnlyStaff && canManageRow(row) && user?.role === 'SUPER_ADMIN' && (
            <button
              onClick={() => handlePermanentDeleteTrigger(row.staff_id)}
              disabled={row.user_id === user?.user_id || row.staff_role === 'SUPER_ADMIN'}
              className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-danger disabled:opacity-30"
              title="Delete Permanently"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ) 
    }
  ];

  const allowedStaffRoles = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER', 'ACCOUNTS_MANAGER'];

  return (
    <div className="space-y-6 animate-slideup">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-brand-blue" />
            Agency Staff Directory
          </h1>
          <p className="text-xs text-slate-500">Configure dashboard security access for managers, route managers, and administrators.</p>
        </div>
      </div>

      {/* Search and Filters Row */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            placeholder="Search by Staff ID, Name, or Department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:max-w-xs border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brand-accent bg-slate-50 font-semibold"
          />

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brand-accent bg-slate-50 font-semibold text-slate-650"
          >
            <option value="">All Departments</option>
            {[...new Set(staff.map(s => s.department).filter(Boolean))].map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-brand-accent bg-slate-50 font-semibold text-slate-650"
          >
            <option value="">All Roles</option>
            <option value="SUPER_ADMIN">SUPER ADMIN</option>
            <option value="ADMIN">ADMIN</option>
            <option value="ACCOUNTS_MANAGER">ACCOUNTS MANAGER</option>
            <option value="INVENTORY_MANAGER">INVENTORY MANAGER</option>
            <option value="ORDER_MANAGER">ORDER MANAGER</option>
            <option value="DELIVERY_MANAGER">DELIVERY MANAGER</option>
          </select>
        </div>
        
        {!isReadOnlyStaff && (
          <button
            onClick={() => setAddOpen(true)}
            className="rounded-xl bg-brand-accent px-4 py-2.5 text-xs font-semibold text-white shadow hover:bg-brand-accent/90 flex items-center justify-center gap-1.5 transition-all shrink-0 animate-pulse-slow"
          >
            <UserPlus className="h-4 w-4" /> Register Staff
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filteredStaff}
        isLoading={isLoading}
        emptyMessage="No staff members registered."
      />

      {/* Add Staff Modal */}
      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Register Agency Staff Member"
        size="md"
      >
        <form onSubmit={handleAddStaff} className="space-y-4 text-xs font-semibold text-slate-600">
          {formError && (
            <div className="bg-danger/10 border border-danger/20 text-danger p-3 rounded-lg text-xs font-semibold text-center">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-1 text-slate-500">Full Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Sharma"
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Phone Number</label>
              <input
                type="text"
                required
                placeholder="e.g. +91 99999-99901"
                value={staffForm.phone}
                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div className="col-span-2">
              <label className="block mb-1 text-slate-500">Email Address (Username)</label>
              <input
                type="email"
                required
                placeholder="e.g. rahul@rrmedicals.in"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Account Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Department</label>
              <input
                type="text"
                placeholder="e.g. Logistics"
                value={staffForm.department}
                onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div className="col-span-2">
              <label className="block mb-1 text-slate-500">Residential Address</label>
              <input
                type="text"
                placeholder="e.g. Sector-15, Rohini, Delhi"
                value={staffForm.address}
                onChange={(e) => setStaffForm({ ...staffForm, address: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            {/* Add profile photo upload field */}
            <div className="col-span-2 flex flex-col items-center space-y-3 p-4 bg-slate-100 rounded-xl border border-slate-200">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">[ Profile Picture ]</label>
              
              <div className="h-16 w-16 rounded-full overflow-hidden border-2 border-brand-accent flex items-center justify-center bg-white shadow-inner">
                {staffForm.profilePhoto ? (
                  <img src={staffForm.profilePhoto} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <span className="font-bold text-slate-400 text-xl">{staffForm.name ? staffForm.name.charAt(0).toUpperCase() : 'S'}</span>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => addFileRef.current?.click()}
                  className="bg-white border border-slate-250 hover:bg-slate-50 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-[10px] shadow-sm transition-colors"
                >
                  Upload New Photo
                </button>
                {staffForm.profilePhoto && (
                  <button
                    type="button"
                    onClick={() => setStaffForm({ ...staffForm, profilePhoto: '' })}
                    className="bg-red-50 hover:bg-red-100 text-red-650 font-bold px-3 py-1.5 rounded-lg text-[10px] border border-red-200 transition-colors"
                  >
                    Remove Photo
                  </button>
                )}
              </div>

              <input
                type="file"
                ref={addFileRef}
                onChange={handleAddPhotoUpload}
                accept=".jpg,.jpeg,.png,.webp,.gif"
                className="hidden"
              />
              <p className="text-[9px] text-slate-400 font-semibold tracking-wide">Supported formats: JPG, JPEG, PNG, WEBP, GIF (Max 5MB)</p>
            </div>
            
            {/* Multi-role selections */}
            <div>
              <label className="block mb-1 text-slate-500">Primary Role</label>
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="ACCOUNTS_MANAGER">ACCOUNTS MANAGER</option>
                <option value="INVENTORY_MANAGER">INVENTORY MANAGER</option>
                <option value="ORDER_MANAGER">ORDER MANAGER</option>
                <option value="DELIVERY_MANAGER">DELIVERY MANAGER</option>
              </select>
            </div>
            <div>
              <label className="block mb-1 text-slate-500">Secondary Role (Optional)</label>
              <select
                value={staffForm.role === 'ADMIN' ? '' : (staffForm.secondaryRole || '')}
                onChange={(e) => setStaffForm({ ...staffForm, secondaryRole: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium font-semibold"
                disabled={staffForm.role === 'ADMIN'}
              >
                <option value="">{staffForm.role === 'ADMIN' ? 'No Secondary Role' : 'None'}</option>
                {staffForm.role !== 'ADMIN' && allowedStaffRoles.filter(r => r !== staffForm.role).map(role => (
                  <option key={role} value={role}>{role.replace('_', ' ')}</option>
                ))}
              </select>
            </div>

            {allowedStaffRoles.includes(staffForm.role) && (
              <div className="col-span-2">
                <label className="block mb-1 text-slate-500 font-semibold text-xs">Staff ID</label>
                <div className="flex items-center">
                  <span className="bg-slate-200 border border-slate-300 border-r-0 rounded-l-lg px-3 py-2 text-xs font-bold text-slate-650 select-none">
                    {staffForm.role === 'ACCOUNTS_MANAGER' ? 'AM' :
                     staffForm.role === 'DELIVERY_MANAGER' ? 'DM' :
                     staffForm.role === 'INVENTORY_MANAGER' ? 'IM' : 'OM'}
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="Enter numeric ID suffix (e.g. 1001)"
                    value={staffForm.staffSuffix || ''}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '');
                      setStaffForm({ ...staffForm, staffSuffix: val });
                    }}
                    className="w-full border border-slate-300 rounded-r-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium font-mono"
                  />
                </div>
              </div>
            )}

          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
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
              Save Staff Profile
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Deactivate Dialog */}
      <ConfirmDialog
        isOpen={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onConfirm={handleDeactivateStaff}
        title="Block Staff Account"
        message="Are you sure you want to deactivate this staff profile? This will block their dashboard session immediately."
        confirmText="Deactivate Member"
        variant="danger"
        isLoading={deactivateLoading}
      />

      {/* Confirm Permanent Delete Dialog */}
      <ConfirmDialog
        isOpen={permDeleteOpen}
        onClose={() => setPermDeleteOpen(false)}
        onConfirm={handlePermanentDeleteStaff}
        title="Permanently Delete Staff?"
        message="This action cannot be undone. The staff account and login access will be permanently removed from RR MEDICAL AGENCY."
        confirmText="Delete Permanently"
        variant="danger"
        isLoading={deleteLoading}
      />

      {/* Staff Details & Inline Edit Modal */}
      <Modal
        isOpen={detailsOpen}
        onClose={() => {
          setDetailsOpen(false);
          setSelectedStaff(null);
          setIsEditing(false);
        }}
        title={isEditing ? "Edit Staff Profile" : "Staff Details Summary"}
        size="lg"
      >
        {selectedStaff && (
          <div className="space-y-4 text-slate-700 text-xs animate-slideup">
            
            {/* Modal Heading Info */}
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                {selectedStaff.profile_photo ? (
                  <img
                    src={selectedStaff.profile_photo}
                    alt="profile"
                    className="h-10 w-10 rounded-full object-cover border border-slate-200"
                    onError={(e) => { e.target.src = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256"; }}
                  />
                ) : (
                  <div className="h-10 w-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600 text-sm">
                    {selectedStaff.staff_name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-base font-bold text-slate-800">{selectedStaff.staff_name}</h2>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">
                    {selectedStaff.staff_role.replace('_', ' ')} 
                    {selectedStaff.secondary_role && ` + ${selectedStaff.secondary_role.replace('_', ' ')}`}
                  </p>
                </div>
              </div>
              <StatusBadge status={selectedStaff.status} />
            </div>

            {isEditing ? (
              /* Inline Profile Editing Form */
              <form onSubmit={handleSaveEdit} className="space-y-4 font-semibold text-slate-600">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-150 rounded-xl p-4">
                  <div>
                    <label className="block mb-1 text-slate-400">Full Name</label>
                    <input
                      type="text"
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-400">Phone Number</label>
                    <input
                      type="text"
                      required
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-400">Email Address</label>
                    <input
                      type="email"
                      required
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-400">Department</label>
                    <input
                      type="text"
                      placeholder="e.g. Sales"
                      value={editForm.department}
                      onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800 font-medium"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block mb-1 text-slate-400">Address Location</label>
                    <input
                      type="text"
                      placeholder="Street, City, State..."
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800 font-medium"
                    />
                  </div>
                  {/* Edit profile photo upload field */}
                  <div className="col-span-2 flex flex-col items-center space-y-3 p-4 bg-slate-100 rounded-xl border border-slate-200">
                    <label className="block text-[10px] font-bold text-slate-550 uppercase tracking-wider">[ Profile Picture ]</label>
                    
                    <div className="h-16 w-16 rounded-full overflow-hidden border-2 border-brand-accent flex items-center justify-center bg-white shadow-inner">
                      {editForm.profilePhoto ? (
                        <img src={editForm.profilePhoto} alt="Preview" className="h-full w-full object-cover" />
                      ) : (
                        <span className="font-bold text-slate-400 text-xl">{editForm.name ? editForm.name.charAt(0).toUpperCase() : 'S'}</span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => editFileRef.current?.click()}
                        className="bg-white border border-slate-250 hover:bg-slate-50 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-[10px] shadow-sm transition-colors"
                      >
                        Upload New Photo
                      </button>
                      {editForm.profilePhoto && (
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, profilePhoto: '' })}
                          className="bg-red-50 hover:bg-red-100 text-red-650 font-bold px-3 py-1.5 rounded-lg text-[10px] border border-red-200 transition-colors"
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>

                    <input
                      type="file"
                      ref={editFileRef}
                      onChange={handleEditPhotoUpload}
                      accept=".jpg,.jpeg,.png,.webp,.gif"
                      className="hidden"
                    />
                    <p className="text-[9px] text-slate-400 font-semibold tracking-wide">Supported formats: JPG, JPEG, PNG, WEBP, GIF (Max 5MB)</p>
                  </div>
                  
                  {/* Role unions */}
                  <div>
                    <label className="block mb-1 text-slate-400">Primary Role</label>
                    <select
                      value={editForm.role}
                      onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="ACCOUNTS_MANAGER">ACCOUNTS MANAGER</option>
                      <option value="INVENTORY_MANAGER">INVENTORY MANAGER</option>
                      <option value="ORDER_MANAGER">ORDER MANAGER</option>
                      <option value="DELIVERY_MANAGER">DELIVERY MANAGER</option>
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-slate-400">Secondary Role</label>
                    <select
                      value={(editForm.role === 'ADMIN' || editForm.role === 'SUPER_ADMIN') ? '' : (editForm.secondaryRole || '')}
                      onChange={(e) => setEditForm({ ...editForm, secondaryRole: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800"
                      disabled={editForm.role === 'ADMIN' || editForm.role === 'SUPER_ADMIN'}
                    >
                      <option value="">{(editForm.role === 'ADMIN' || editForm.role === 'SUPER_ADMIN') ? 'No Secondary Role' : 'None'}</option>
                      {!(editForm.role === 'ADMIN' || editForm.role === 'SUPER_ADMIN') && allowedStaffRoles.filter(r => r !== editForm.role).map(role => (
                        <option key={role} value={role}>{role.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>
                  
                  {/* Staff ID */}
                  {allowedStaffRoles.includes(editForm.role) && (
                    <div>
                      <label className="block mb-1 text-slate-400 font-semibold text-[10px]">Staff ID</label>
                      <div className="flex items-center">
                        <span className="bg-slate-100 border border-slate-350 border-r-0 rounded-l-lg px-2.5 py-1.5 text-xs font-bold text-slate-550 select-none font-mono">
                          {editForm.role === 'ACCOUNTS_MANAGER' ? 'AM' :
                           editForm.role === 'DELIVERY_MANAGER' ? 'DM' :
                           editForm.role === 'INVENTORY_MANAGER' ? 'IM' : 'OM'}
                        </span>
                        <input
                          type="text"
                          required
                          value={editForm.staffSuffix || ''}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            setEditForm({ ...editForm, staffSuffix: val });
                          }}
                          className="w-full border border-slate-350 rounded-r-lg px-2 py-1.5 text-xs bg-white text-slate-800 font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {/* Status Selection */}
                  <div>
                    <label className="block mb-1 text-slate-400">Working Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      className="w-full border border-slate-350 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-800"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                </div>

                {/* Edit Actions buttons */}
                <div className="flex justify-end gap-3 border-t border-slate-100 pt-3 mt-4">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="text-xs font-semibold text-slate-500 hover:underline"
                  >
                    Cancel Edit
                  </button>
                  <Button
                    type="submit"
                    variant="navy"
                    isLoading={isUpdating}
                    className="px-4 py-2 text-xs font-bold"
                  >
                    Save Changes
                  </Button>
                </div>
              </form>
            ) : (
              /* Static profile details summary */
              <>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 bg-slate-50 border border-slate-100 rounded-xl p-4">
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Staff ID</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {allowedStaffRoles.includes(selectedStaff.staff_role) ? selectedStaff.business_id : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Profile ID</span>
                    <span className="font-bold text-slate-700">#ST-{selectedStaff.staff_id}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Phone Number</span>
                    <span className="font-bold text-slate-700">
                      {user?.admin_authority === 1 && (selectedStaff.staff_role === 'ADMIN' || selectedStaff.staff_role === 'SUPER_ADMIN') 
                        ? 'Restricted (Confidential)' 
                        : selectedStaff.phone}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Email Address</span>
                    <span className="font-bold text-slate-700">
                      {user?.admin_authority === 1 && (selectedStaff.staff_role === 'ADMIN' || selectedStaff.staff_role === 'SUPER_ADMIN') 
                        ? 'Restricted (Confidential)' 
                        : selectedStaff.email}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Department</span>
                    <span className="font-bold text-slate-700">{selectedStaff.department || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Primary Role</span>
                    <span className="font-bold text-slate-700 uppercase text-[10px] bg-slate-200/60 px-2 py-0.5 rounded">{selectedStaff.staff_role.replace('_', ' ')}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Secondary Role</span>
                    <span className="font-bold text-slate-700 uppercase text-[10px] bg-brand-blue/10 text-brand-blue px-2 py-0.5 rounded">
                      {selectedStaff.secondary_role ? selectedStaff.secondary_role.replace('_', ' ') : 'None'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                    <span className="text-slate-400 font-bold">Created Date</span>
                    <span className="font-bold text-slate-700">
                      {selectedStaff.created_at ? new Date(selectedStaff.created_at).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5 col-span-2">
                    <span className="text-slate-400 font-bold">Last Updated</span>
                    <span className="font-bold text-slate-700">
                      {selectedStaff.updated_at ? formatDate(selectedStaff.updated_at) : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between pb-0 col-span-2">
                    <span className="text-slate-400 font-bold block mb-1">Residential Address</span>
                    <span className="font-bold text-slate-700 block text-right">
                      {user?.admin_authority === 1 && (selectedStaff.staff_role === 'ADMIN' || selectedStaff.staff_role === 'SUPER_ADMIN') 
                        ? 'Restricted (Confidential)' 
                        : (selectedStaff.address || 'N/A')}
                    </span>
                  </div>

                  {/* Administrative Access Info */}
                  {['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(selectedStaff.staff_role) && (
                    <div className="col-span-2 border-t border-slate-200/60 pt-3 mt-1.5 space-y-2">
                      <h4 className="text-slate-800 font-bold uppercase tracking-wider text-[10px]">Administrative Access</h4>
                      <div className="grid grid-cols-2 gap-3 bg-slate-100/50 border border-slate-200/50 rounded-xl p-3">
                        <div className="flex justify-between border-b border-slate-200/40 pb-1.5 col-span-2">
                          <span className="text-slate-400 font-bold">Status</span>
                          <span className={`font-bold px-2 py-0.5 rounded text-[9px] ${
                            selectedStaff.admin_authority === 1 
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 uppercase font-bold' 
                              : 'bg-slate-200/60 text-slate-600 uppercase font-bold'
                          }`}>
                            {selectedStaff.admin_authority === 1 ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        {selectedStaff.admin_authority === 1 && (
                          <>
                            <div className="flex justify-between border-b border-slate-200/40 pb-1.5">
                              <span className="text-slate-400 font-bold">Granted By</span>
                              <span className="font-bold text-slate-800">{selectedStaff.delegated_by_name || 'SUPER_ADMIN'}</span>
                            </div>
                            <div className="flex justify-between border-b border-slate-200/40 pb-1.5">
                              <span className="text-slate-400 font-bold">Granted On</span>
                              <span className="font-bold text-slate-800">
                                {selectedStaff.delegated_at ? new Date(selectedStaff.delegated_at).toLocaleString() : 'N/A'}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Reset Password block inline toggle */}
                {resetOpen && (
                  <form onSubmit={handleResetPassword} className="bg-slate-50 border border-slate-200 p-3 rounded-xl flex gap-2 items-center animate-slideup">
                    <div className="flex-1">
                      <input
                        type="password"
                        placeholder="Enter new password (min 8 chars)..."
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full border border-slate-350 rounded-lg px-3 py-1.5 text-xs bg-white text-slate-800"
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="navy"
                      isLoading={resetLoading}
                      className="px-4 py-2 text-xs"
                    >
                      Save Password
                    </Button>
                    <button
                      type="button"
                      onClick={() => setResetOpen(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4.5 w-4.5" />
                    </button>
                  </form>
                )}

                {/* Action buttons footer */}
                <div className="flex justify-between items-center border-t border-slate-100 pt-3 flex-wrap gap-2">
                  <div className="flex gap-2">
                    {/* Activate/Deactivate */}
                    {canEdit && selectedStaff.staff_role !== 'SUPER_ADMIN' && (
                      selectedStaff.status === 'ACTIVE' ? (
                        <button
                          onClick={() => handleDeactivateTrigger(selectedStaff.staff_id)}
                          className="rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-bold py-1.5 px-3 text-xs border border-amber-200 transition-colors"
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          onClick={() => handleActivateStaff(selectedStaff.staff_id)}
                          className="rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold py-1.5 px-3 text-xs border border-emerald-200 transition-colors"
                        >
                          Activate Account
                        </button>
                      )
                    )}

                    {/* Reset Password */}
                    {canEdit && user?.role === 'SUPER_ADMIN' && (
                      <button
                        onClick={() => setResetOpen(true)}
                        className="rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-1.5 px-3 text-xs border border-slate-200 flex items-center gap-1 transition-colors"
                      >
                        <Key className="h-3 w-3" />
                        Reset Password
                      </button>
                    )}

                    {/* Grant/Revoke Authority (SUPER_ADMIN only, manager roles only) */}
                    {canEdit && user?.role === 'SUPER_ADMIN' && ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(selectedStaff.staff_role) && (
                      selectedStaff.admin_authority === 1 ? (
                        <button
                          onClick={() => handleToggleAdminAuthority(selectedStaff.staff_id, false)}
                          className="rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold py-1.5 px-3 text-xs border border-red-200 transition-colors"
                        >
                          Revoke Admin Authority
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleAdminAuthority(selectedStaff.staff_id, true)}
                          className="rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold py-1.5 px-3 text-xs border border-blue-200 transition-colors"
                        >
                          Grant Admin Authority
                        </button>
                      )
                    )}
                  </div>

                  {/* Edit profile & Delete permanently */}
                  <div className="flex gap-2">
                    {canEdit && (
                      <button
                        onClick={handleStartEdit}
                        className="rounded-lg bg-brand-accent hover:bg-brand-accent/90 text-white font-bold py-1.5 px-4 text-xs shadow flex items-center gap-1 transition-all"
                      >
                        <Edit2 className="h-3 w-3" />
                        Edit Profile
                      </button>
                    )}
                    {canEdit && user?.role === 'SUPER_ADMIN' && (
                      <button
                        onClick={() => {
                          setDetailsOpen(false);
                          handlePermanentDeleteTrigger(selectedStaff.staff_id);
                        }}
                        disabled={selectedStaff.user_id === user?.user_id || selectedStaff.user_id === 1}
                        className="rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold py-1.5 px-3 text-xs border border-red-200 transition-colors disabled:opacity-50"
                      >
                        Delete Permanently
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StaffPage;
