import React, { useEffect, useState, useContext } from 'react';
import { 
  Gift, Plus, Search, Calendar, FileText, Download, Edit3, Trash2, CheckCircle2, XCircle, RefreshCw, Award, BarChart3, Settings
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Button from '../../components/ui/Button.jsx';
import useToast from '../../hooks/useToast.js';
import offerService from '../../services/offerService.js';
import medicineService from '../../services/medicineService.js';
import customerService from '../../services/customerService.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDate } from '../../utils/formatDate.js';

export const OffersPage = () => {
  const { showToast } = useToast();
  const { user } = useContext(AuthContext);
  const isFullAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  // Tabs state: 'configs', 'logs', 'analytics'
  const [activeTab, setActiveTab] = useState('configs');
  const [isLoading, setIsLoading] = useState(true);

  // Data states
  const [configs, setConfigs] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [medicines, setMedicines] = useState([]);

  // Filters state for logs
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [selectedConfig, setSelectedConfig] = useState(null);

  // Form states for rule configuration
  const [formTitle, setFormTitle] = useState('');
  const [formRuleType, setFormRuleType] = useState('BUY_X_GET_Y_FREE');
  const [formBuyMedicineId, setFormBuyMedicineId] = useState('');
  const [formBuyQty, setFormBuyQty] = useState('');
  const [formSpendAmount, setFormSpendAmount] = useState('');
  const [formFreeMedicineId, setFormFreeMedicineId] = useState('');
  const [formFreeQty, setFormFreeQty] = useState('1');
  const [formPriority, setFormPriority] = useState('1');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formStatus, setFormStatus] = useState('ACTIVE');
  
  // Custom Offer Form States
  const [customers, setCustomers] = useState([]);
  const [formDescription, setFormDescription] = useState('');
  const [formCustomerType, setFormCustomerType] = useState('All Customers');
  const [formCustomerId, setFormCustomerId] = useState('');
  const [searchCustomerQuery, setSearchCustomerQuery] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);

  // Search filter for dropdowns
  const [searchBuyMedQuery, setSearchBuyMedQuery] = useState('');
  const [searchFreeMedQuery, setSearchFreeMedQuery] = useState('');

  const loadData = async () => {
    try {
      setIsLoading(true);
      const configsRes = await offerService.getConfig();
      setConfigs(configsRes);

      const params = { startDate, endDate };
      const reportRes = await offerService.getReport(params);
      setReportData(reportRes);
    } catch (e) {
      showToast('Failed to load offers data.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadMedicines = async () => {
    try {
      const meds = await medicineService.getAll();
      setMedicines(meds);
    } catch (e) {
      console.error('Failed to load medicines list', e);
    }
  };

  const loadCustomers = async () => {
    try {
      const custs = await customerService.getAll();
      setCustomers(custs);
    } catch (e) {
      console.error('Failed to load customers list', e);
    }
  };

  useEffect(() => {
    loadData();
    loadMedicines();
    loadCustomers();
  }, [startDate, endDate]);

  const handleOpenAddConfig = () => {
    if (!isFullAdmin) {
      showToast('Only administrators can configure offer rules.', 'error');
      return;
    }
    setSelectedConfig(null);
    setFormTitle('');
    setFormRuleType('BUY_X_GET_Y_FREE');
    setFormBuyMedicineId('');
    setFormBuyQty('');
    setFormSpendAmount('');
    setFormFreeMedicineId('');
    setFormFreeQty('1');
    setFormPriority('1');
    setFormStartDate('');
    setFormEndDate('');
    setFormStatus('ACTIVE');
    setFormDescription('');
    setFormCustomerType('All Customers');
    setFormCustomerId('');
    setSearchCustomerQuery('');
    setSearchBuyMedQuery('');
    setSearchFreeMedQuery('');
    setConfigModalOpen(true);
  };

  const handleOpenEditConfig = (config) => {
    if (!isFullAdmin) {
      showToast('Only administrators can edit rules.', 'error');
      return;
    }
    setSelectedConfig(config);
    setFormTitle(config.title);
    setFormRuleType(config.rule_type);
    setFormBuyMedicineId(config.buy_medicine_id || '');
    setFormBuyQty(config.buy_qty || '');
    setFormSpendAmount(config.spend_amount || '');
    setFormFreeMedicineId(config.free_medicine_id || '');
    setFormFreeQty(config.free_qty ? String(config.free_qty) : '');
    setFormPriority(String(config.priority));
    setFormStartDate(config.start_date ? config.start_date.split('T')[0] : '');
    setFormEndDate(config.end_date ? config.end_date.split('T')[0] : '');
    setFormStatus(config.status);
    setFormDescription(config.description || '');
    setFormCustomerType(config.customer_type || 'All Customers');
    setFormCustomerId(config.customer_id || '');

    const buyMedName = medicines.find(m => m.medicine_id === config.buy_medicine_id)?.medicine_name || '';
    const freeMedName = medicines.find(m => m.medicine_id === config.free_medicine_id)?.medicine_name || '';
    setSearchBuyMedQuery(buyMedName);
    setSearchFreeMedQuery(freeMedName);

    const custName = customers.find(c => c.customer_id === config.customer_id)?.business_name || '';
    setSearchCustomerQuery(custName);

    setConfigModalOpen(true);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();

    if (!formTitle.trim()) {
      showToast('Campaign Title is mandatory.', 'error');
      return;
    }
    if (formRuleType !== 'CUSTOM') {
      if (!formFreeMedicineId) {
        showToast('Please select a free medicine item.', 'error');
        return;
      }
      if (parseInt(formFreeQty) < 1) {
        showToast('Free Quantity must be at least 1.', 'error');
        return;
      }
    } else {
      if (formCustomerType === 'Specific Customer' && !formCustomerId) {
        showToast('Please select a specific customer.', 'error');
        return;
      }
    }

    const payload = {
      title: formTitle,
      offer_type: formRuleType === 'CUSTOM' ? 'MANUAL' : 'AUTOMATIC',
      rule_type: formRuleType,
      buy_medicine_id: formRuleType === 'BUY_X_GET_Y_FREE' ? formBuyMedicineId : null,
      buy_qty: formRuleType === 'BUY_X_GET_Y_FREE' ? parseInt(formBuyQty) : null,
      spend_amount: formRuleType === 'SPEND_X_GET_Y_FREE' ? parseFloat(formSpendAmount) : null,
      free_medicine_id: formRuleType === 'CUSTOM' ? null : formFreeMedicineId,
      free_qty: formRuleType === 'CUSTOM' ? null : parseInt(formFreeQty),
      priority: parseInt(formPriority) || 1,
      start_date: formStartDate || null,
      end_date: formEndDate || null,
      status: formStatus,
      description: formDescription || null,
      customer_type: formCustomerType || null,
      customer_id: formCustomerType === 'Specific Customer' ? formCustomerId : null
    };

    try {
      if (selectedConfig) {
        await offerService.updateConfig(selectedConfig.offer_config_id, payload);
        showToast('Offer configuration updated successfully.', 'success');
      } else {
        await offerService.createConfig(payload);
        showToast('Offer configuration created successfully.', 'success');
      }
      setConfigModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save configuration.', 'error');
    }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    if (user?.role !== 'SUPER_ADMIN') {
      showToast('Only Super Admin can activate or deactivate rules.', 'error');
      return;
    }
    const targetStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await offerService.updateConfigStatus(id, targetStatus);
      showToast(`Campaign status updated to ${targetStatus}.`, 'success');
      loadData();
    } catch (e) {
      showToast('Failed to toggle status.', 'error');
    }
  };

  const handleExportCSV = () => {
    if (!reportData || !reportData.offersLog || reportData.offersLog.length === 0) {
      showToast('No history records available to export.', 'warning');
      return;
    }
    const headers = ['Date', 'Order ID', 'Customer Client', 'Complimentary Product', 'Gift Qty', 'Offer Type', 'Reason', 'Cost Value (INR)', 'Notes', 'Applied By'];
    const rows = reportData.offersLog.map(log => [
      formatDate(log.created_at).split(',')[0],
      `#${log.order_id}`,
      log.business_name,
      log.medicine_name,
      `${log.quantity} Packs`,
      (log.rule_type === 'CUSTOM' || log.offer_config_id === null) ? 'Custom' : 'Automatic',
      log.reason,
      log.estimated_cost,
      log.notes || '',
      log.applied_by_name || 'System'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "B2B_Wholesale_Offers_History.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPDF = () => {
    window.print();
  };

  // Helper mapping medicine names
  const getMedName = (id) => {
    return medicines.find(m => m.medicine_id === id)?.medicine_name || 'N/A';
  };

  const filteredLogs = reportData?.offersLog ? reportData.offersLog.filter(log => {
    const q = searchQuery.toLowerCase();
    return log.business_name.toLowerCase().includes(q) ||
           log.medicine_name.toLowerCase().includes(q) ||
           log.reason.toLowerCase().includes(q) ||
           String(log.order_id).includes(q);
  }) : [];

  return (
    <div className="space-y-6 animate-fadein p-2 md:p-6">
      
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Gift className="h-6 w-6 text-brand-accent" /> Offers Management
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Configure automatic campaign rules, award manual relationship gifts, and review wholesale B2B promotional costs.
          </p>
        </div>
        {isFullAdmin && (
          <button
            onClick={handleOpenAddConfig}
            className="flex items-center gap-1.5 bg-brand-accent hover:bg-brand-accent/90 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow transition-all"
          >
            <Plus className="h-4 w-4" /> Create Offer Rule
          </button>
        )}
      </div>

      {/* KPI Cards Section */}
      {reportData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today's Campaign Cost</span>
            <span className="text-2xl font-bold text-brand-accent block mt-1">{formatCurrency(reportData.kpis.todayCost)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Monthly Campaign Cost</span>
            <span className="text-2xl font-bold text-slate-700 block mt-1">{formatCurrency(reportData.kpis.monthlyCost)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Yearly Campaign Cost</span>
            <span className="text-2xl font-bold text-slate-700 block mt-1">{formatCurrency(reportData.kpis.yearlyCost)}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Applied Gifts</span>
            <span className="text-2xl font-bold text-emerald-700 block mt-1">{reportData.kpis.totalCount} Products</span>
          </div>
        </div>
      )}

      {/* Tabs Layout */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('configs')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
            activeTab === 'configs' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Automatic Rules Config
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
            activeTab === 'logs' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Offers History Logs
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
            activeTab === 'analytics' ? 'border-brand-accent text-brand-accent' : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Loyal Clients & Analytics
        </button>
      </div>

      {/* Tab Panels */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        
        {/* Tab 1: Configuration Rules */}
        {activeTab === 'configs' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800">Predefined Automatic Offer Campaigns</h3>
            <DataTable
              columns={[
                { header: 'Campaign Title', accessor: 'title' },
                { header: 'Rule Type', accessor: 'rule_type', render: (val) => val.replace(/_/g, ' ') },
                { header: 'Buy Product', accessor: 'buy_medicine_id', render: (val, row) => row.rule_type === 'CUSTOM' ? 'N/A (Custom Offer)' : (val ? getMedName(val) : 'N/A (Spend Rule)') },
                { header: 'Buy Qty', accessor: 'buy_qty', render: (val, row) => row.rule_type === 'CUSTOM' ? '-' : (val ? `${val} Packs` : '-') },
                { header: 'Spend Limit', accessor: 'spend_amount', render: (val, row) => row.rule_type === 'CUSTOM' ? '-' : (val ? formatCurrency(val) : '-') },
                { header: 'Free Gift', accessor: 'free_medicine_id', render: (val, row) => row.rule_type === 'CUSTOM' ? 'Decided manually' : getMedName(val) },
                { header: 'Gift Qty', accessor: 'free_qty', render: (val, row) => row.rule_type === 'CUSTOM' ? 'Decided manually' : `${val} Packs` },
                { header: 'Priority', accessor: 'priority', render: (val) => `Level ${val}` },
                { header: 'Status', accessor: 'status', render: (val, row) => (
                  <button
                    onClick={() => handleToggleStatus(row.offer_config_id, val)}
                    disabled={user?.role !== 'SUPER_ADMIN'}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 ${
                      val === 'ACTIVE' 
                        ? 'bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-205'
                        : 'bg-slate-100 border-slate-300 text-slate-500 hover:bg-slate-150'
                    }`}
                  >
                    {val === 'ACTIVE' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {val}
                  </button>
                )},
                { header: 'Actions', accessor: 'offer_config_id', render: (val, row) => (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleOpenEditConfig(row)}
                      className="text-brand-accent hover:underline font-bold text-[10px]"
                    >
                      Edit
                    </button>
                  </div>
                )}
              ]}
              data={configs}
              isLoading={isLoading}
              emptyMessage="No automatic rules currently configured."
            />
          </div>
        )}

        {/* Tab 2: Logs & History */}
        {activeTab === 'logs' && (
          <div className="space-y-6">
            
            {/* Filter controls row */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-50 p-4 border border-slate-200 rounded-xl shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white text-slate-700"
                  />
                </div>
                <div className="relative pt-4.5">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none mt-4.5">
                    <Search className="h-3.5 w-3.5 text-slate-400" />
                  </span>
                  <input
                    type="text"
                    placeholder="Search keywords..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 border border-slate-300 rounded-lg px-3 py-1.5 text-xs bg-white text-slate-700 w-48"
                  />
                </div>
              </div>

              {/* Export Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3 py-2 rounded-lg transition-all shadow-sm"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
                <button
                  onClick={handlePrintPDF}
                  className="flex items-center gap-1 bg-slate-600 hover:bg-slate-700 text-white font-bold text-xs px-3 py-2 rounded-lg transition-all shadow-sm"
                >
                  <FileText className="h-3.5 w-3.5" /> Print PDF
                </button>
              </div>
            </div>

            {/* Audit Log Table */}
            <DataTable
              columns={[
                { header: 'Date', accessor: 'created_at', render: (val) => formatDate(val).split(',')[0] },
                { header: 'Order ID', accessor: 'order_id', render: (val) => `#${val}` },
                { header: 'Customer Client', accessor: 'business_name' },
                { header: 'Complimentary Medicine', accessor: 'medicine_name' },
                { header: 'Qty Gifted', accessor: 'quantity', render: (val) => `${val} Packs` },
                { header: 'Est. Cost', accessor: 'estimated_cost', render: (val) => formatCurrency(val) },
                { header: 'Offer Type', accessor: 'offer_config_id', render: (val, row) => (row.rule_type === 'CUSTOM' || val === null) ? 'Custom' : 'Automatic' },
                { header: 'Reason', accessor: 'reason' },
                { header: 'Applied By', accessor: 'applied_by_name', render: (val) => val || 'System' }
              ]}
              data={filteredLogs}
              isLoading={isLoading}
              emptyMessage="No offers history recorded for the selected period."
            />
          </div>
        )}

        {/* Tab 3: Loyal Customers & Analytics */}
        {activeTab === 'analytics' && reportData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Top Loyal Customers Table */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Award className="h-4.5 w-4.5 text-brand-accent" /> Top Loyal Customers (Offers Cost Value)
              </h4>
              <DataTable
                columns={[
                  { header: 'Business Client Name', accessor: 'business_name' },
                  { header: 'Gifts Count', accessor: 'count', render: (val) => `${val} times` },
                  { header: 'Total Estimated Value', accessor: 'totalCost', render: (val) => formatCurrency(val) }
                ]}
                data={reportData.customerWise}
                isLoading={isLoading}
                emptyMessage="No customer analytics data."
              />
            </div>

            {/* Top Complimentary Products Table */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <BarChart3 className="h-4.5 w-4.5 text-emerald-600 animate-pulse" /> Most Frequently Gifted Medicine Items
              </h4>
              <DataTable
                columns={[
                  { header: 'Medicine Name', accessor: 'medicine_name' },
                  { header: 'Total Qty Gifted', accessor: 'totalQty', render: (val) => `${val} Packs` },
                  { header: 'Total Cost Value', accessor: 'totalCost', render: (val) => formatCurrency(val) }
                ]}
                data={reportData.medicineWise}
                isLoading={isLoading}
                emptyMessage="No products analytics data."
              />
            </div>

          </div>
        )}

      </div>

      {/* Config Add/Edit modal */}
      <Modal
        isOpen={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
        title={selectedConfig ? "Edit Offer Campaign Campaign" : "Add Offer Config Rule"}
        size="lg"
      >
        <form onSubmit={handleSaveConfig} className="space-y-4 text-xs font-semibold text-slate-600">
          
          <div>
            <label className="block text-slate-500 mb-1">Campaign Title</label>
            <input
              type="text"
              placeholder="e.g. Festival Special Dolo Promo"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-700"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-500 mb-1">Rule Type</label>
              <select
                value={formRuleType}
                onChange={(e) => setFormRuleType(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              >
                <option value="BUY_X_GET_Y_FREE">Buy X Product Get Y FREE</option>
                <option value="SPEND_X_GET_Y_FREE">Spend X Amount Get Y FREE</option>
                <option value="CUSTOM">Custom Offer ⭐</option>
              </select>
            </div>
            
            <div>
              <label className="block text-slate-500 mb-1">Priority Level</label>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              >
                <option value="1">Level 1 - Low</option>
                <option value="2">Level 2 - Medium</option>
                <option value="3">Level 3 - High</option>
                <option value="5">Level 5 - Critical Priority</option>
              </select>
            </div>
          </div>

          {/* Conditional Field: Buy Product Select */}
          {formRuleType === 'BUY_X_GET_Y_FREE' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-slideup">
              <div>
                <label className="block text-slate-500 mb-1">Search & Select Buy Medicine</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search buy product name..."
                    value={searchBuyMedQuery}
                    onChange={(e) => setSearchBuyMedQuery(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                  />
                  {searchBuyMedQuery && (
                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto divide-y divide-slate-100">
                      {medicines
                        .filter(m => m.medicine_name.toLowerCase().includes(searchBuyMedQuery.toLowerCase()))
                        .map(m => (
                          <button
                            key={m.medicine_id}
                            type="button"
                            onClick={() => {
                              setFormBuyMedicineId(m.medicine_id);
                              setSearchBuyMedQuery(m.medicine_name);
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-[11px]"
                          >
                            {m.medicine_name}
                          </button>
                        ))
                      }
                    </div>
                  )}
                </div>
              </div>
              
              <div>
                <label className="block text-slate-500 mb-1">Required Buy Quantity (Packs)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 20"
                  value={formBuyQty}
                  onChange={(e) => setFormBuyQty(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-700"
                  required
                />
              </div>
            </div>
          )}

          {/* Conditional Field: Spend Limit Amount */}
          {formRuleType === 'SPEND_X_GET_Y_FREE' && (
            <div className="animate-slideup">
              <label className="block text-slate-500 mb-1">Required Minimum Spend Amount (₹)</label>
              <input
                type="number"
                min="1000"
                placeholder="e.g. 50000"
                value={formSpendAmount}
                onChange={(e) => setFormSpendAmount(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-700"
                required
              />
            </div>
          )}

          {/* Complimentary Free Product Config */}
          {formRuleType !== 'CUSTOM' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-500 mb-1">Search & Select Free Medicine</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search free product name..."
                    value={searchFreeMedQuery}
                    onChange={(e) => setSearchFreeMedQuery(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                  />
                  {searchFreeMedQuery && (
                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto divide-y divide-slate-100">
                      {medicines
                        .filter(m => m.medicine_name.toLowerCase().includes(searchFreeMedQuery.toLowerCase()))
                        .map(m => (
                          <button
                            key={m.medicine_id}
                            type="button"
                            onClick={() => {
                              setFormFreeMedicineId(m.medicine_id);
                              setSearchFreeMedQuery(m.medicine_name);
                            }}
                            className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-[11px]"
                          >
                            {m.medicine_name}
                          </button>
                        ))
                      }
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Free Quantity Awarded (Packs)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 5"
                  value={formFreeQty}
                  onChange={(e) => setFormFreeQty(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-700"
                  required
                />
              </div>
            </div>
          )}

          {formRuleType === 'CUSTOM' && (
            <div className="space-y-4 animate-slideup">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1">Eligible Customer Type</label>
                  <select
                    value={formCustomerType}
                    onChange={(e) => {
                      setFormCustomerType(e.target.value);
                      if (e.target.value !== 'Specific Customer') {
                        setFormCustomerId('');
                        setSearchCustomerQuery('');
                      }
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-700 font-semibold"
                  >
                    <option value="All Customers">All Customers</option>
                    <option value="Premium Customers">Premium Customers</option>
                    <option value="Gold Customers">Gold Customers</option>
                    <option value="Silver Customers">Silver Customers</option>
                    <option value="VIP Customers">VIP Customers</option>
                    <option value="Specific Customer">Specific Customer</option>
                  </select>
                </div>

                {formCustomerType === 'Specific Customer' && (
                  <div>
                    <label className="block text-slate-500 mb-1">Search & Select Customer</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Type business name..."
                        value={searchCustomerQuery}
                        onFocus={() => setIsCustomerDropdownOpen(true)}
                        onChange={(e) => {
                          setSearchCustomerQuery(e.target.value);
                          setIsCustomerDropdownOpen(true);
                        }}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
                      />
                      {isCustomerDropdownOpen && (
                        <>
                          <div 
                            className="fixed inset-0 z-40 bg-transparent" 
                            onClick={() => setIsCustomerDropdownOpen(false)}
                          />
                          <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-40 overflow-y-auto divide-y divide-slate-100 relative z-50">
                            {customers
                              .filter(c => c.business_name.toLowerCase().includes(searchCustomerQuery.toLowerCase()))
                              .map(c => (
                                <button
                                  key={c.customer_id}
                                  type="button"
                                  onClick={() => {
                                    setFormCustomerId(c.customer_id);
                                    setSearchCustomerQuery(c.business_name);
                                    setIsCustomerDropdownOpen(false);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-[11px] text-slate-750 font-semibold relative z-50"
                                >
                                  {c.business_name} ({c.customer_type})
                                </button>
                              ))
                            }
                            {customers.filter(c => c.business_name.toLowerCase().includes(searchCustomerQuery.toLowerCase())).length === 0 && (
                              <div className="p-3 text-center text-slate-400 text-[11px]">No customers found.</div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Offer Description (Instructions / Notes)</label>
                <textarea
                  placeholder="Describe the target rewards or guidelines for Order Managers..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 resize-none font-medium h-20 text-slate-705"
                ></textarea>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-500 mb-1">Campaign Start Date</label>
              <input
                type="date"
                value={formStartDate}
                onChange={(e) => setFormStartDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-750"
              />
            </div>
            
            <div>
              <label className="block text-slate-500 mb-1">Campaign End Date</label>
              <input
                type="date"
                value={formEndDate}
                onChange={(e) => setFormEndDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium text-slate-755"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Initial Status</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50 font-medium"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 mt-6">
            <button
              type="button"
              onClick={() => setConfigModalOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Cancel
            </button>
            <Button
              type="submit"
              className="px-5 text-xs py-3"
            >
              Save Campaign Configuration
            </Button>
          </div>

        </form>
      </Modal>

    </div>
  );
};

export default OffersPage;
