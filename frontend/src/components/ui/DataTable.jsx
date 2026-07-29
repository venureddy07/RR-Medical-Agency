import React, { useState } from 'react';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import EmptyState from './EmptyState.jsx';

export const DataTable = ({ 
  columns, 
  data, 
  isLoading = false, 
  emptyMessage = "No records found.",
  searchPlaceholder = "Search records...",
  searchKey = "",
  rowClassName
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  // Handle in-memory filtering if searchKey is provided
  const filteredData = React.useMemo(() => {
    if (!data) return [];
    if (!searchQuery || !searchKey) return data;
    
    return data.filter(row => {
      const val = row[searchKey];
      if (val === undefined || val === null) return false;
      return String(val).toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [data, searchQuery, searchKey]);

  // Pagination calculations
  const totalPages = Math.ceil(filteredData.length / rowsPerPage);
  const paginatedData = React.useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredData.slice(start, start + rowsPerPage);
  }, [filteredData, currentPage]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  return (
    <div className="w-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-slideup">
      {/* Top search bar if searchable */}
      {searchKey && (
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="w-full max-w-xs border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent bg-slate-50"
          />
        </div>
      )}

      {/* Table container (Desktop / Tablet view) */}
      <div className="overflow-x-auto hidden md:block">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-semibold uppercase tracking-wider">
              {columns.map((col) => (
                <th key={col.header} className="px-6 py-4">{col.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
            {isLoading ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-4">
                  <LoadingSkeleton rows={5} />
                </td>
              </tr>
            ) : paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12">
                  <EmptyState message={emptyMessage} />
                </td>
              </tr>
            ) : (
              paginatedData.map((row, index) => {
                const customClass = rowClassName ? rowClassName(row) : '';
                return (
                  <tr key={index} className={`hover:bg-slate-50 transition-colors ${customClass}`}>
                    {columns.map((col) => (
                      <td key={col.header} className="px-6 py-4">
                        {col.cell ? col.cell(row) : row[col.accessor]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List container (below 768px) */}
      <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-750">
        {isLoading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : paginatedData.length === 0 ? (
          <div className="p-6">
            <EmptyState message={emptyMessage} />
          </div>
        ) : (
          paginatedData.map((row, index) => {
            const customClass = rowClassName ? rowClassName(row) : '';
            return (
              <div key={index} className={`p-5 hover:bg-slate-50/55 dark:hover:bg-slate-800/40 transition-colors space-y-3.5 ${customClass}`}>
                {columns.map((col) => {
                  const headerText = col.header || '';
                  return (
                    <div key={col.header} className="flex justify-between items-start gap-4 text-xs">
                      {headerText && (
                        <span className="font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider min-w-[90px]">
                          {headerText}
                        </span>
                      )}
                      <div className={`text-slate-700 dark:text-slate-350 font-semibold ${!headerText ? 'w-full flex justify-end gap-2' : 'text-right'}`}>
                        {col.cell ? col.cell(row) : row[col.accessor]}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Footer */}
      {!isLoading && totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
          <span className="text-xs text-slate-500">
            Showing {(currentPage - 1) * rowsPerPage + 1} to {Math.min(currentPage * rowsPerPage, filteredData.length)} of {filteredData.length} records
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Prev
            </button>
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => handlePageChange(i + 1)}
                className={`rounded px-3 py-1.5 text-xs font-medium ${currentPage === i + 1 ? 'bg-brand-accent text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                {i + 1}
              </button>
            ))}
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataTable;
