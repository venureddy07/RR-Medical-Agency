import React, { useState, useContext, useRef } from 'react';
import { Camera, Key, Lock, User, Phone, MapPin, Mail, Layers, ShieldCheck, Calendar, X, Trash2 } from 'lucide-react';
import { AuthContext } from '../../context/AuthContext.jsx';
import authService from '../../services/authService.js';
import Button from '../ui/Button.jsx';
import useToast from '../../hooks/useToast.js';
import { formatDate } from '../../utils/formatDate.js';

export const UserProfileModal = ({ isOpen, onClose }) => {
  const { user, updateUserProfile } = useContext(AuthContext);
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  // Profile Edit States
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    address: '',
    profilePhoto: ''
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password Reset States
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  if (!isOpen || !user) return null;

  const details = user.details || {};
  const isCustomer = user.role === 'USER';
  const name = isCustomer ? details.contact_person : details.staff_name;
  const photo = details.profile_photo || '';

  const handleStartEdit = () => {
    setEditForm({
      fullName: name || '',
      phone: details.phone || '',
      address: details.address || '',
      profilePhoto: photo
    });
    setIsEditing(true);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      showToast('Profile image must be less than 5 MB.', 'error');
      return;
    }

    // Validate formats
    const allowedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedFormats.includes(file.type)) {
      showToast('Supported formats: JPG, JPEG, PNG, WEBP, GIF.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setEditForm(prev => ({ ...prev, profilePhoto: reader.result }));
      showToast('New photo selected. Save profile to write changes.', 'info');
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setEditForm(prev => ({ ...prev, profilePhoto: '' }));
    showToast('Photo queued for removal. Save profile to apply.', 'info');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const data = await authService.updateProfile({
        fullName: editForm.fullName,
        phone: editForm.phone,
        address: editForm.address,
        profilePhoto: editForm.profilePhoto
      });

      updateUserProfile(data.user);
      showToast('Profile details updated successfully!', 'success');
      setIsEditing(false);
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to update profile.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    const { oldPassword, newPassword, confirmPassword } = passwordForm;

    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }

    // Complexity validations
    const hasUppercase = /[A-Z]/.test(newPassword);
    const hasLowercase = /[a-z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);
    const hasSpecial = /[!@#$%^&*(),.?\":{}|<>]/.test(newPassword);
    const hasMinLength = newPassword && newPassword.length >= 8;

    if (!hasMinLength || !hasUppercase || !hasLowercase || !hasNumber || !hasSpecial) {
      showToast('Password must be at least 8 characters long, contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.', 'error');
      return;
    }

    setIsSavingPassword(true);
    try {
      await authService.changePassword(oldPassword, newPassword);
      showToast('Password changed successfully. Check your email for confirmation.', 'success');
      setIsResettingPassword(false);
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || 'Failed to change password.', 'error');
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadein">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-brand-navy text-white px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-brand-accent" />
            <h2 className="text-sm font-bold uppercase tracking-wider">User Account Profile</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-700 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-slate-700 font-semibold">
          {/* Avatar / Identity Card */}
          <div className="flex flex-col items-center text-center space-y-3 pb-4 border-b border-slate-100">
            <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-brand-blue flex items-center justify-center bg-brand-blue/10 text-brand-blue font-bold text-3xl shadow-sm">
              {photo ? (
                <img src={photo} alt="avatar" className="h-full w-full object-cover" />
              ) : (
                name?.charAt(0).toUpperCase()
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-800">{name || 'User Account'}</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">
                {user.role?.replace('_', ' ')}
                {details.secondary_role && ` + ${details.secondary_role?.replace('_', ' ')}`}
              </p>
            </div>
          </div>

          {isResettingPassword ? (
            /* RESET PASSWORD SUB-FORM */
            <form onSubmit={handleSavePassword} className="space-y-4 animate-slideup">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="font-bold text-slate-800 flex items-center gap-1">
                  <Lock className="h-4 w-4 text-brand-accent" /> Reset Password Credentials
                </h4>
                
                <div>
                  <label className="block mb-1 text-slate-500">Current Password</label>
                  <input
                    type="password"
                    required
                    value={passwordForm.oldPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })}
                    className="w-full border border-slate-350 rounded-lg px-3 py-2 text-xs bg-white"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-slate-500">New Password</label>
                  <input
                    type="password"
                    required
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    className="w-full border border-slate-350 rounded-lg px-3 py-2 text-xs bg-white"
                  />
                </div>

                <div>
                  <label className="block mb-1 text-slate-500">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    className="w-full border border-slate-350 rounded-lg px-3 py-2 text-xs bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsResettingPassword(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-bold text-slate-500 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <Button
                  type="submit"
                  variant="navy"
                  isLoading={isSavingPassword}
                  className="px-5 py-2 font-bold"
                >
                  Save Password
                </Button>
              </div>
            </form>
          ) : isEditing ? (
            /* EDIT PROFILE FORM */
            <form onSubmit={handleSaveProfile} className="space-y-4 animate-slideup">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 gap-4">
                
                {/* Profile Picture Management Upload Area */}
                <div className="col-span-2 flex flex-col items-center space-y-3 p-4 bg-slate-100 rounded-xl border border-slate-200">
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">[ Profile Picture ]</label>
                  
                  {/* Current image preview */}
                  <div className="h-20 w-20 rounded-full overflow-hidden border-2 border-brand-accent flex items-center justify-center bg-white shadow-inner">
                    {editForm.profilePhoto ? (
                      <img src={editForm.profilePhoto} alt="Current Image" className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-bold text-slate-400 text-2xl">{name?.charAt(0).toUpperCase()}</span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-white border border-slate-250 hover:bg-slate-50 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-[11px] shadow-sm transition-colors"
                    >
                      Upload New Photo
                    </button>
                    {editForm.profilePhoto && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="bg-red-50 hover:bg-red-100 text-red-600 font-bold px-3 py-1.5 rounded-lg text-[11px] border border-red-200 transition-colors"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handlePhotoUpload}
                    accept=".jpg,.jpeg,.png,.webp,.gif"
                    className="hidden"
                  />
                  <p className="text-[9px] text-slate-400 font-semibold tracking-wide">Supported formats: JPG, JPEG, PNG, WEBP, GIF (Max 5MB)</p>
                </div>

                <div className="col-span-2">
                  <label className="block mb-1 text-slate-450">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="w-full border border-slate-350 rounded-lg px-3 py-2 text-xs bg-white"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block mb-1 text-slate-455">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full border border-slate-350 rounded-lg px-3 py-2 text-xs bg-white"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block mb-1 text-slate-400">Email Address (Non-Editable)</label>
                  <input
                    type="text"
                    disabled
                    value={user.email}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-slate-100 text-slate-400"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block mb-1 text-slate-450">Residential Address</label>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full border border-slate-350 rounded-lg px-3 py-2 text-xs bg-white"
                    placeholder="Enter street, location details..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-bold text-slate-500 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <Button
                  type="submit"
                  variant="navy"
                  isLoading={isSavingProfile}
                  className="px-5 py-2 font-bold"
                >
                  Save Profile
                </Button>
              </div>
            </form>
          ) : (
            /* STATIC DETAILS SUMMARY VIEW */
            <>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 bg-slate-50 border border-slate-100 rounded-xl p-4">
                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-450 font-bold">Account ID</span>
                  <span className="font-bold text-slate-700 font-mono">
                    {isCustomer ? `#C-${details.customer_id}` : `#ST-${details.staff_id}`}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-450 font-bold">System ID</span>
                  <span className="font-bold text-slate-700 font-mono">{user.business_id}</span>
                </div>

                <div className="flex justify-between border-b border-slate-200/60 pb-1.5 col-span-2">
                  <span className="text-slate-450 font-bold">Email Address</span>
                  <span className="font-bold text-slate-700">{user.email}</span>
                </div>

                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-450 font-bold">Phone Number</span>
                  <span className="font-bold text-slate-700">{details.phone || 'N/A'}</span>
                </div>

                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-450 font-bold">Account Status</span>
                  <span className="font-bold text-brand-blue uppercase">{user.account_status}</span>
                </div>

                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-450 font-bold">Department</span>
                  <span className="font-bold text-slate-700">{details.department || 'N/A'}</span>
                </div>

                <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                  <span className="text-slate-450 font-bold">Primary Role</span>
                  <span className="font-bold text-slate-700 uppercase text-[10px] bg-slate-200 px-2 py-0.5 rounded">
                    {user.role?.replace('_', ' ')}
                  </span>
                </div>

                {details.secondary_role && (
                  <div className="flex justify-between border-b border-slate-200/60 pb-1.5 col-span-2">
                    <span className="text-slate-450 font-bold">Secondary Role</span>
                    <span className="font-bold text-brand-blue uppercase text-[10px] bg-brand-blue/5 px-2 py-0.5 rounded">
                      {details.secondary_role?.replace('_', ' ')}
                    </span>
                  </div>
                )}

                <div className="flex justify-between border-b border-slate-200/60 pb-1.5 col-span-2">
                  <span className="text-slate-450 font-bold">Joined Date</span>
                  <span className="font-bold text-slate-700">{formatDate(user.created_at)}</span>
                </div>

                <div className="flex justify-between pb-0 col-span-2">
                  <span className="text-slate-450 font-bold">Address location</span>
                  <span className="font-bold text-slate-700 text-right max-w-[250px] truncate" title={details.address}>
                    {details.address || 'N/A'}
                  </span>
                </div>

                {user.admin_authority === 1 && (
                  <div className="col-span-2 border-t border-slate-200/60 pt-3 mt-1.5 space-y-1.5">
                    <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                      <span className="text-slate-450 font-bold">Delegated Admin Authority</span>
                      <span className="font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[10px]">Enabled</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
                      <span className="text-slate-450 font-bold">Granted By</span>
                      <span className="font-bold text-slate-700">{user.delegated_by_name || 'SUPER_ADMIN'}</span>
                    </div>
                    <div className="flex justify-between pb-0">
                      <span className="text-slate-450 font-bold">Granted On</span>
                      <span className="font-bold text-slate-700">
                        {user.delegated_at ? new Date(user.delegated_at).toLocaleString() : 'N/A'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex justify-between items-center border-t border-slate-100 pt-4 flex-wrap gap-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsResettingPassword(true)}
                    className="rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-3 text-xs border border-slate-200 flex items-center gap-1.5 transition-colors"
                  >
                    <Key className="h-3.5 w-3.5" /> Reset Password
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleStartEdit}
                    className="rounded-lg bg-brand-accent hover:bg-brand-accent/90 text-white font-bold py-2 px-4 text-xs shadow-sm flex items-center gap-1 transition-all"
                  >
                    Edit Profile
                  </button>
                  <button
                    onClick={onClose}
                    className="rounded-lg border border-slate-200 px-4 py-2 font-bold text-slate-500 hover:bg-slate-50 text-xs transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserProfileModal;
