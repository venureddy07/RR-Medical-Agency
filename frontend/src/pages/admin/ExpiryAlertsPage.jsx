import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, AlertCircle, AlertTriangle, CheckCircle, ShieldAlert } from 'lucide-react';
import inventoryService from '../../services/inventoryService.js';
import { formatDateOnly } from '../../utils/formatDate.js';
import Button from '../../components/ui/Button.jsx';

export const ExpiryAlertsPage = () => {
  const [alerts, setAlerts] = useState({
    expired: [],
    within30Days: [],
    within60Days: [],
    within90Days: [],
    safe: []
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        setIsLoading(true);
        const data = await inventoryService.getExpiryAlerts();
        setAlerts(data);
      } catch (e) {
        console.error("Failed to load expiry priority alerts", e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAlerts();
  }, []);

  const renderSection = (title, list, style, icon) => {
    const Icon = icon;
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className={`text-sm font-bold border-b border-slate-100 pb-3 flex items-center gap-2 ${style}`}>
          <Icon className="h-5 w-5" />
          <span>{title} ({list.length})</span>
        </h3>

        {list.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No batches found in this category.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {list.map((batch) => (
              <div key={batch.batch_id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-800">
                    {batch.medicine_name} <span className="text-[10px] text-slate-400 font-normal">({batch.brand_name})</span>
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Batch: <span className="font-bold">{batch.batch_number}</span> • Manufacturer: {batch.manufacturer}
                  </p>
                </div>
                <div className="flex items-center gap-6 justify-between sm:justify-end">
                  <div className="text-right">
                    <p className="text-slate-400">Available Qty</p>
                    <p className="font-bold text-slate-700">{batch.quantity} Packs</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Expiry Date</p>
                    <p className="font-bold text-slate-700">{formatDateOnly(batch.expiry_date)}</p>
                  </div>
                  <div className="w-24 text-right">
                    <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      title.includes('Expired') 
                        ? 'bg-danger/10 text-danger border border-danger/20' 
                        : title.includes('30') 
                          ? 'bg-orange-100 text-orange-800' 
                          : title.includes('60') 
                            ? 'bg-amber-100 text-amber-800' 
                            : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {batch.daysLeft <= 0 ? 'Expired' : `${batch.daysLeft} days`}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slideup">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link 
          to="/admin/inventory" 
          className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Expiry Priority alerts</h1>
          <p className="text-xs text-slate-500 font-medium">Batches organized using the manual Min Heap expiry prioritizer (earliest expiry on top).</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex py-20 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Expired (Danger Red) */}
          {renderSection("Expired Batches (Action Required)", alerts.expired, "text-danger", ShieldAlert)}

          {/* 2. 30 Days (Dark Orange) */}
          {renderSection("Expiring Within 30 Days (Immediate FEFO depletion)", alerts.within30Days, "text-orange-600", AlertCircle)}

          {/* 3. 60 Days (Amber) */}
          {renderSection("Expiring Within 60 Days", alerts.within60Days, "text-amber-500", AlertTriangle)}

          {/* 4. 90 Days (Yellow) */}
          {renderSection("Expiring Within 90 Days", alerts.within90Days, "text-yellow-600", AlertTriangle)}

          {/* 5. Safe (Green) */}
          {renderSection("Safe Stock Batches", alerts.safe, "text-success", CheckCircle)}
        </div>
      )}
    </div>
  );
};

export default ExpiryAlertsPage;
