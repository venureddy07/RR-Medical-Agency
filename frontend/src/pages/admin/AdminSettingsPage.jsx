import React, { useState } from 'react';
import { Shield, Key, Save, HelpCircle } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import Button from '../../components/ui/Button.jsx';
import apiService from '../../services/api.js';

export const AdminSettingsPage = () => {
  const { user } = useAuth();
  
  // Profile settings
  const [profile, setProfile] = useState({
    name: user?.name || 'Administrator',
    phone: '+91 99999-99901'
  });
  
  // Password settings
  const [passwords, setPasswords] = useState({
    oldPassword: '', newPassword: '', confirmPassword: ''
  });

  const [isLoading, setIsLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setIsLoading(true);

    try {
      // Mock profile saving
      setTimeout(() => {
        setMsg('Profile configuration updated.');
        setIsLoading(false);
      }, 1000);
    } catch (e) {
      setErr('Failed to update settings.');
      setIsLoading(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');

    if (passwords.newPassword !== passwords.confirmPassword) {
      return setErr('Passwords do not match.');
    }

    setIsLoading(true);
    try {
      await apiService.post('/auth/change-password', {
        oldPassword: passwords.oldPassword,
        newPassword: passwords.newPassword
      });
      setMsg('Account password changed successfully.');
      setPasswords({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      console.error(error);
      setErr(error.response?.data?.message || 'Failed to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 animate-slideup">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">System settings</h1>
        <p className="text-xs text-slate-500 font-medium">Configure administrative parameters and credentials.</p>
      </div>

      {msg && (
        <div className="bg-success/15 border border-success/30 text-success p-3 rounded-lg text-xs font-semibold text-center">
          {msg}
        </div>
      )}

      {err && (
        <div className="bg-danger/10 border border-danger/20 text-danger p-3 rounded-lg text-xs font-semibold text-center">
          {err}
        </div>
      )}

      {/* Profile info */}
      <form onSubmit={handleProfileSave} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2">
          <Shield className="h-4.5 w-4.5 text-brand-accent" />
          <span>Profile configuration</span>
        </h3>

        <div className="grid grid-cols-1 gap-4 text-xs font-semibold text-slate-500">
          <div>
            <label className="block mb-1">Account Email (Username)</label>
            <input
              type="text"
              disabled
              value={user?.email || 'admin1@rrmedicals.in'}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-100 font-medium cursor-not-allowed"
            />
          </div>
          {['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(user?.role) && (
            <div>
              <label className="block mb-1">Staff ID</label>
              <input
                type="text"
                disabled
                value={user?.business_id || ''}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-100 font-medium cursor-not-allowed font-mono font-bold text-slate-700"
              />
            </div>
          )}
          <div>
            <label className="block mb-1">Full Name</label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>
          <div>
            <label className="block mb-1">Phone Number</label>
            <input
              type="text"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
            className="text-xs py-2 px-5 flex items-center gap-1.5"
          >
            <Save className="h-4 w-4" /> Save Profile Details
          </Button>
        </div>
      </form>

      {/* Change Password */}
      <form onSubmit={handlePasswordSave} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2">
          <Key className="h-4.5 w-4.5 text-brand-accent" />
          <span>Change Account Password</span>
        </h3>

        <div className="grid grid-cols-1 gap-4 text-xs font-semibold text-slate-500">
          <div>
            <label className="block mb-1">Old Password</label>
            <input
              type="password"
              required
              value={passwords.oldPassword}
              onChange={(e) => setPasswords({ ...passwords, oldPassword: e.target.value })}
              placeholder="••••••••"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>
          <div>
            <label className="block mb-1">New Password</label>
            <input
              type="password"
              required
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              placeholder="••••••••"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>
          <div>
            <label className="block mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              placeholder="••••••••"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="navy"
            isLoading={isLoading}
            className="text-xs py-2 px-5 flex items-center gap-1.5"
          >
            <Key className="h-4 w-4" /> Change Password
          </Button>
        </div>
      </form>
    </div>
  );
};

export default AdminSettingsPage;
