import React, { useEffect, useState } from 'react';
import { ShieldCheck, User, Save, Lock } from 'lucide-react';
import customerService from '../../services/customerService.js';
import authService from '../../services/authService.js';
import useAuth from '../../hooks/useAuth.js';
import Button from '../../components/ui/Button.jsx';

export const BusinessProfilePage = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState({
    business_name: '',
    business_type: '',
    drug_license_number: '',
    gst_number: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pin_code: ''
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      const data = await authService.getMe();
      setProfile(data.user.details);
    } catch (e) {
      console.error("Failed to load business profile", e);
      setErrorMsg("Failed to load profile details.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsSaving(true);

    try {
      const editPayload = {
        contactPerson: profile.contact_person,
        phone: profile.phone,
        email: profile.email,
        address: profile.address,
        city: profile.city,
        state: profile.state,
        pinCode: profile.pin_code
      };

      await customerService.updateProfile(editPayload);
      setSuccessMsg('Business contact information updated successfully.');
      
      // Reload profile
      fetchProfile();
    } catch (err) {
      console.error("Failed to update profile", err);
      setErrorMsg("Failed to update business details.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-slideup">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Business Profile</h1>
        <p className="text-xs text-slate-500 font-medium">Manage your pharmacy or hospital contact credentials.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {successMsg && (
          <div className="bg-success/15 border border-success/30 text-success p-3 rounded-lg text-xs font-semibold text-center">
            {successMsg}
          </div>
        )}
        
        {errorMsg && (
          <div className="bg-danger/10 border border-danger/20 text-danger p-3 rounded-lg text-xs font-semibold text-center">
            {errorMsg}
          </div>
        )}

        {/* Immutable registration parameters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Lock className="h-4.5 w-4.5 text-slate-400" />
            <span>Verified B2B Credentials</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
              <span className="text-slate-400 font-semibold block mb-0.5">Business Name</span>
              <span className="font-bold text-slate-700">{profile.business_name}</span>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
              <span className="text-slate-400 font-semibold block mb-0.5">Business Entity Type</span>
              <span className="font-bold text-slate-700">{profile.business_type}</span>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
              <span className="text-slate-400 font-semibold block mb-0.5">Drug License Number</span>
              <span className="font-bold text-slate-700 font-mono">{profile.drug_license_number}</span>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
              <span className="text-slate-400 font-semibold block mb-0.5">GSTIN Number</span>
              <span className="font-bold text-slate-700 font-mono">{profile.gst_number}</span>
            </div>
          </div>

          <p className="text-[10px] text-slate-400">
            * Verified drug license and GST numbers are locked. Contact RR MEDICAL AGENCY administrator to update verified business information.
          </p>
        </div>

        {/* Mutable contact details */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2">
            <User className="h-4.5 w-4.5 text-brand-accent" />
            <span>Contact Information</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Contact Person</label>
              <input
                type="text"
                required
                value={profile.contact_person}
                onChange={(e) => setProfile({ ...profile, contact_person: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Phone Number</label>
              <input
                type="text"
                required
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 font-semibold mb-1">Contact Email Address</label>
              <input
                type="email"
                required
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-500 font-semibold mb-1">Business Address</label>
              <textarea
                rows="2"
                required
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium"
              ></textarea>
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">City</label>
              <input
                type="text"
                required
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">State</label>
                <input
                  type="text"
                  required
                  value={profile.state}
                  onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Pincode</label>
                <input
                  type="text"
                  required
                  value={profile.pin_code}
                  onChange={(e) => setProfile({ ...profile, pin_code: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            className="px-6 text-xs flex items-center gap-1.5 py-3"
          >
            <Save className="h-4 w-4" /> Save Business Profile
          </Button>
        </div>
      </form>
    </div>
  );
};

export default BusinessProfilePage;
