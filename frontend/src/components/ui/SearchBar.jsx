import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import medicineService from '../../services/medicineService.js';

export const SearchBar = ({ onSelectMedicine, placeholder = "Search medicines..." }) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (query.trim().length === 0) {
        setSuggestions([]);
        return;
      }

      setIsLoading(true);
      try {
        // Queries Trie.getSuggestions() in the backend!
        const data = await medicineService.getAutocomplete(query);
        setSuggestions(data);
      } catch (error) {
        console.error("Autocomplete search error:", error);
      } finally {
        setIsLoading(false);
      }
    };

    const timer = setTimeout(fetchSuggestions, 200); // 200ms debounce
    return () => clearTimeout(timer);
  }, [query]);

  // Handle outside clicks to close suggestion box
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleItemSelect = (item) => {
    setQuery(item.medicine_name);
    setIsOpen(false);
    if (onSelectMedicine) {
      onSelectMedicine(item);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <input
          type="text"
          placeholder={placeholder}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setIsOpen(true); }}
          className="w-full pl-11 pr-10 py-3 rounded-xl border border-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent text-sm bg-white"
        />
        <Search className="absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
        
        {isLoading && (
          <Loader2 className="absolute right-4 top-3.5 h-4 w-4 animate-spin text-slate-400" />
        )}
      </div>

      <AnimatePresence>
        {isOpen && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden glass"
          >
            <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto text-sm text-slate-700">
              {suggestions.map((item) => (
                <li
                  key={item.medicine_id}
                  onClick={() => handleItemSelect(item)}
                  className="px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-between"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{item.medicine_name}</span>
                    <span className="block text-xs text-slate-400">{item.brand_name} • {item.manufacturer}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-semibold text-slate-500">Pack: {item.pack_type}</span>
                    <span className="block text-xs text-brand-accent font-bold mt-0.5">₹{item.wholesale_price}</span>
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SearchBar;
