import React from 'react';
import { PackageOpen } from 'lucide-react';

export const EmptyState = ({ message = "No data available." }) => {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 mb-3 shadow-inner">
        <PackageOpen className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-slate-500">{message}</p>
    </div>
  );
};

export default EmptyState;
