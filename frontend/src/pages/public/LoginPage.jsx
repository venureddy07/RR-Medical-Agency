import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, LogIn, ArrowLeft } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import useToast from '../../hooks/useToast.js';

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [formData, setFormData] = useState({ emailOrBusinessId: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const user = await login(formData.emailOrBusinessId, formData.password);
      showToast('Logged in successfully!', 'success');
      
      // Role redirection
      if (user.role === 'USER') {
        navigate('/user/home');
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err) {
      console.error("Login failed:", err);
      const msg = err.response?.data?.message || 'Login failed. Please check your credentials.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-brand-light px-4 py-12 sm:px-6 lg:px-8">
      {/* Back to Home Button */}
      <Link
        to="/"
        className="absolute top-4 left-4 sm:top-6 sm:left-6 flex items-center gap-2 px-4 py-2 text-xs font-bold text-brand-blue bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md hover:bg-slate-50 transition-all hover:-translate-x-0.5"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Home</span>
      </Link>

      <div className="w-full max-w-md space-y-8 bg-white p-8 rounded-2xl border border-slate-200 shadow-xl">
        
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-accent text-white shadow-md">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-brand-navy">Portal Sign In</h2>
          <p className="mt-2 text-xs text-slate-500">
            For verified pharmacies, medical shops, and distribution administrators
          </p>
        </div>

        {/* Error notification */}
        {error && (
          <div className="rounded-lg bg-danger/10 border border-danger/30 p-3 text-xs text-danger text-center font-medium">
            {error}
          </div>
        )}

        {/* Login Form */}
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4 rounded-md">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Business ID or Email Address</label>
              <input
                type="text"
                required
                value={formData.emailOrBusinessId}
                onChange={(e) => setFormData({ ...formData, emailOrBusinessId: e.target.value })}
                placeholder="e.g. RRB2B-12345 or user@email.com"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent bg-slate-50"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="••••••••"
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent bg-slate-50"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-brand-accent focus:ring-brand-accent"
              />
              <label htmlFor="remember-me" className="ml-2 block text-xs text-slate-500">
                Remember me
              </label>
            </div>

            <div className="text-xs">
              <a href="#" className="font-medium text-brand-accent hover:underline">
                Forgot password?
              </a>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="group relative flex w-full justify-center rounded-xl bg-brand-blue px-4 py-3 text-sm font-semibold text-white shadow hover:bg-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-accent disabled:opacity-50"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Authenticating...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <LogIn className="h-4 w-4" /> Sign In
                </span>
              )}
            </button>
          </div>
        </form>

        <div className="text-center text-xs text-slate-500 pt-2">
          New business client?{' '}
          <Link to="/request-account" className="font-semibold text-brand-accent hover:underline">
            Request B2B Business Account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
