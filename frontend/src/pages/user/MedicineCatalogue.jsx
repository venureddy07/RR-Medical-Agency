import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Grid, List, CheckCircle, AlertTriangle, X } from 'lucide-react';
import medicineService from '../../services/medicineService.js';
import SearchBar from '../../components/ui/SearchBar.jsx';
import Card from '../../components/ui/Card.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import MedicineDetails from './MedicineDetails.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { MEDICINE_CATEGORIES } from '../../utils/constants.js';

export const MedicineCatalogue = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [medicines, setMedicines] = useState([]);
  const [filteredMeds, setFilteredMeds] = useState([]);
  const [categories, setCategories] = useState(MEDICINE_CATEGORIES);
  
  // Filters state
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('name_asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load medicines
  useEffect(() => {
    const loadMedicines = async () => {
      try {
        setIsLoading(true);
        const data = await medicineService.getAll();
        setMedicines(data);
        setFilteredMeds(data);
      } catch (e) {
        console.error("Failed to load catalog medicines", e);
      } finally {
        setIsLoading(false);
      }
    };
    loadMedicines();
  }, []);

  // Sync details modal with URL query param `?id=xxx`
  useEffect(() => {
    const medicineId = searchParams.get('id');
    if (medicineId && medicines.length > 0) {
      const target = medicines.find(m => m.medicine_id === parseInt(medicineId));
      if (target) {
        setSelectedMedicine(target);
        setDetailModalOpen(true);
      }
    }
  }, [searchParams, medicines]);

  // Apply filters and sorting
  useEffect(() => {
    let result = [...medicines];

    // Category Filter
    if (selectedCategory !== 'All') {
      result = result.filter(m => m.category === selectedCategory);
    }

    // Text Search Filter
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      result = result.filter(m => 
        m.medicine_name.toLowerCase().includes(q) || 
        m.brand_name.toLowerCase().includes(q) || 
        m.composition.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q)
      );
    }

    // Sort Options
    if (sortBy === 'price_asc') {
      result.sort((a, b) => parseFloat(a.wholesale_price) - parseFloat(b.wholesale_price));
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => parseFloat(b.wholesale_price) - parseFloat(a.wholesale_price));
    } else if (sortBy === 'name_asc') {
      result.sort((a, b) => a.medicine_name.localeCompare(b.medicine_name));
    } else if (sortBy === 'name_desc') {
      result.sort((a, b) => b.medicine_name.localeCompare(a.medicine_name));
    }

    setFilteredMeds(result);
  }, [medicines, selectedCategory, searchQuery, sortBy]);

  const handleOpenDetails = (med) => {
    setSearchParams({ id: med.medicine_id });
  };

  const handleCloseDetails = () => {
    setSelectedMedicine(null);
    setDetailModalOpen(false);
    setSearchParams({});
  };

  const handleTrieSelect = (med) => {
    setSearchQuery(''); // Clear text search
    setSearchParams({ id: med.medicine_id });
  };

  return (
    <div className="space-y-6 animate-slideup">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Medicine Catalogue</h1>
          <p className="text-xs text-slate-500">Order pharmaceutical medicines in wholesale batches.</p>
        </div>
        
        {/* Toggle layout */}
        <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white shrink-0 self-start sm:self-center">
          <button 
            onClick={() => setViewMode('grid')}
            className={`p-2 transition-colors ${viewMode === 'grid' ? 'bg-brand-accent text-white' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <Grid className="h-4 w-4" />
          </button>
          <button 
            onClick={() => setViewMode('list')}
            className={`p-2 transition-colors ${viewMode === 'list' ? 'bg-brand-accent text-white' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Autocomplete Search Bar & filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
        
        {/* Trie Autocomplete */}
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-500 mb-1">Autocomplete Suggest Search</label>
          <SearchBar onSelectMedicine={handleTrieSelect} placeholder="Type medicine prefix e.g. Dolo..." />
        </div>

        {/* Category Filter */}
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Category</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3 py-3 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
          >
            {categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Sorting selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Sort By</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-3 py-3 text-xs focus:ring-1 focus:ring-brand-accent bg-slate-50"
          >
            <option value="name_asc">Name: A-Z</option>
            <option value="name_desc">Name: Z-A</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Catalogue Display */}
      {isLoading ? (
        <div className="flex py-20 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
        </div>
      ) : filteredMeds.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-16 text-center text-slate-400">
          <p className="text-sm font-semibold">No medicines match your filter criteria.</p>
          <p className="text-xs mt-1">Try resetting category or query text.</p>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="responsive-med-grid">
          {filteredMeds.map((med) => (
            <Card key={med.medicine_id} className="flex flex-col justify-between hover:shadow-lg transition-all border border-slate-200 bg-white">
              <div className="space-y-2">
                <span className="inline-block rounded bg-slate-100 text-[10px] font-semibold text-slate-500 px-2.5 py-0.5">{med.category}</span>
                <h4 className="font-bold text-slate-800 text-sm truncate">{med.medicine_name}</h4>
                <p className="text-xs text-slate-400">{med.brand_name} • {med.manufacturer}</p>
                <p className="text-xs text-slate-500 font-semibold truncate pt-1">{med.composition}</p>
                
                <div className="flex justify-between items-center pt-2">
                  <span className="text-[10px] text-slate-400 font-medium">MOQ: {med.minimum_order_quantity}</span>
                  <StatusBadge status={med.status} />
                </div>
              </div>
              
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">Wholesale Price</span>
                  <span className="text-sm font-bold text-brand-accent">{formatCurrency(med.wholesale_price)}</span>
                </div>
                <button
                  onClick={() => handleOpenDetails(med)}
                  className="rounded-lg bg-brand-blue hover:bg-brand-navy text-white px-3.5 py-2 text-xs font-semibold shadow transition-colors"
                >
                  Order Bulk
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <th className="px-6 py-4">Medicine</th>
                  <th className="px-6 py-4">Brand / Manufacturer</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Wholesale Rate</th>
                  <th className="px-6 py-4">MOQ</th>
                  <th className="px-6 py-4">Availability</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                {filteredMeds.map((med) => (
                  <tr key={med.medicine_id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="font-bold text-slate-800">{med.medicine_name}</span>
                      <span className="block text-[10px] text-slate-400 truncate max-w-xs">{med.composition}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-slate-700">{med.brand_name}</span>
                      <span className="block text-xs text-slate-400">{med.manufacturer}</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">{med.category}</td>
                    <td className="px-6 py-4 font-bold text-brand-accent">{formatCurrency(med.wholesale_price)}</td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-500">{med.minimum_order_quantity} Packs</td>
                    <td className="px-6 py-4"><StatusBadge status={med.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleOpenDetails(med)}
                        className="rounded-lg bg-brand-blue hover:bg-brand-navy text-white px-3 py-1.5 text-xs font-medium"
                      >
                        Order Bulk
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed view Modal */}
      <Modal 
        isOpen={detailModalOpen} 
        onClose={handleCloseDetails} 
        title="Medicine Details"
        size="md"
      >
        {selectedMedicine && (
          <MedicineDetails 
            medicineId={selectedMedicine.medicine_id} 
            onClose={handleCloseDetails} 
          />
        )}
      </Modal>
    </div>
  );
};

export default MedicineCatalogue;
