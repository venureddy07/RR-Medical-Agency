import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileCheck, ClipboardList } from 'lucide-react';
import authService from '../../services/authService.js';
import { BUSINESS_TYPES } from '../../utils/constants.js';

export const RequestAccountPage = () => {
  const [formData, setFormData] = useState({
    businessName: '',
    contactPerson: '',
    businessType: 'Medical Shop',
    drugLicenseNumber: '',
    gstNumber: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pinCode: '',
    password: '',
    confirmPassword: ''
  });

  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [generatedId, setGeneratedId] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match.');
    }

    if (!confirmed) {
      return setError('Please confirm that your provided business license information is correct.');
    }

    setIsLoading(true);
    try {
      const data = await authService.register(formData);
      setGeneratedId(data.businessId);
      setSuccess(true);
    } catch (err) {
      console.error("Account request failed:", err);
      const msg = err.response?.data?.message || 'Failed to submit account request. Please check details.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-light px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-2xl bg-white p-8 rounded-2xl border border-slate-200 shadow-xl space-y-6">
        
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-accent text-white shadow-md">
            <ClipboardList className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-brand-navy">B2B Account Request</h2>
          <p className="mt-1 text-xs text-slate-500">
            Submit your credentials to access wholesale inventory, custom batch rates, and FEFO routing.
          </p>
        </div>

        {success ? (
          <div className="space-y-6 text-center py-6">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success mb-2">
              <ShieldCheck className="h-10 w-10" />
            </div>
            <h3 className="text-xl font-bold text-slate-800">Account Request Submitted!</h3>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 max-w-md mx-auto space-y-2 text-sm text-left">
              <p className="text-slate-600">Your generated Business ID: <strong className="text-brand-blue">{generatedId}</strong></p>
              <p className="text-slate-600">Status: <span className="inline-block rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-semibold px-2 py-0.5 text-xs">PENDING APPROVAL</span></p>
              <p className="text-xs text-slate-400 mt-2">
                Our verification officers will review your Drug License and GST details within 24 business hours. You will receive an approval notification via email.
              </p>
            </div>
            <div>
              <Link to="/login" className="inline-block bg-brand-blue text-white rounded-lg px-6 py-2.5 text-sm font-semibold hover:bg-brand-navy">
                Go to Login Page
              </Link>
            </div>
          </div>
        ) : (
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="rounded-lg bg-danger/10 border border-danger/30 p-3 text-xs text-danger text-center font-medium">
                {error}
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              {/* Business Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Business Name</label>
                <input
                  type="text"
                  required
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  placeholder="e.g. Sai Medical Store"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* Owner Contact */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Owner / Contact Name</label>
                <input
                  type="text"
                  required
                  value={formData.contactPerson}
                  onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  placeholder="e.g. Vijay Kumar"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* Business Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Business Type</label>
                <select
                  value={formData.businessType}
                  onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                >
                  {BUSINESS_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* Drug License */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Drug License Number</label>
                <input
                  type="text"
                  required
                  value={formData.drugLicenseNumber}
                  onChange={(e) => setFormData({ ...formData, drugLicenseNumber: e.target.value })}
                  placeholder="e.g. DL-2089542-MS"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* GST Number */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">GSTIN Number</label>
                <input
                  type="text"
                  required
                  value={formData.gstNumber}
                  onChange={(e) => setFormData({ ...formData, gstNumber: e.target.value })}
                  placeholder="e.g. 07AAAAA1111A1Z1"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* Email */}
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Business Email Address</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="contact@business.com"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* Address */}
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Business Address</label>
                <textarea
                  rows="2"
                  required
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Shop No, Building Name, Street..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none"
                ></textarea>
              </div>

              {/* City */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* State & Pincode */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">State</label>
                  <input
                    type="text"
                    required
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">PIN Code</label>
                  <input
                    type="text"
                    required
                    value={formData.pinCode}
                    onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Create Password</label>
                <input
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
                />
              </div>
            </div>

            {/* Checkbox confirmation */}
            <div className="flex items-start">
              <input
                id="confirmed"
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="h-4 w-4 mt-0.5 rounded border-slate-300 text-brand-accent focus:ring-brand-accent"
              />
              <label htmlFor="confirmed" className="ml-2 text-[11px] text-slate-500 leading-normal">
                I confirm that the provided B2B license numbers, GST details, owner information, and credentials are correct and belong to a registered business medical entity.
              </label>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 bg-brand-accent hover:bg-brand-accent/90 text-white font-semibold py-3 px-4 rounded-xl text-sm shadow hover:scale-[1.01] transition-all disabled:opacity-50"
              >
                {isLoading ? 'Submitting Details...' : 'Submit Account Request'}
              </button>
              <Link to="/login" className="text-xs font-semibold text-slate-500 hover:underline">
                Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default RequestAccountPage;
