import React from 'react';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const AccessDeniedPage = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-[500px] text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-850 shadow-lg max-w-lg mx-auto mt-16 animate-fadein">
      <div className="bg-red-50 dark:bg-red-950/30 p-4 rounded-full text-red-600 dark:text-red-400 mb-6">
        <ShieldAlert className="h-16 w-16" />
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight mb-2 text-slate-900 dark:text-slate-50">403 Access Denied</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-8 max-w-xs">
        You do not have the required permissions to view this resource. Contact your administrator if you believe this is an error.
      </p>
      <div className="flex gap-4 w-full">
        <button
          onClick={() => navigate(-1)}
          className="flex-1 flex items-center justify-center gap-2 py-2 px-4 border border-slate-350 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 font-bold transition-all text-xs"
        >
          <ArrowLeft className="h-4 w-4" /> Go Back
        </button>
        <button
          onClick={() => navigate('/admin/home')}
          className="flex-1 flex items-center justify-center gap-2 py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all text-xs"
        >
          <Home className="h-4 w-4" /> Home
        </button>
      </div>
    </div>
  );
};

export default AccessDeniedPage;
