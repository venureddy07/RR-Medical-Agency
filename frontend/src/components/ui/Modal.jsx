import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export const Modal = ({ isOpen, onClose, title, children, size = 'md' }) => {
  // Listen for escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Disable background page scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const sizes = {
    sm: "md:w-[min(420px,90vw)]",
    md: "md:w-[min(900px,92vw)]",
    lg: "md:w-[min(1200px,95vw)]",
    xl: "md:w-[min(1400px,96vw)]"
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-0 md:px-4">
          {/* Backdrop Overlay */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={`relative rounded-t-3xl md:rounded-2xl bg-white dark:bg-slate-850 shadow-2xl z-50 flex flex-col w-full h-[95vh] md:h-auto max-h-[100vh] md:max-h-[90vh] overflow-y-auto mt-auto md:mt-0 ${sizes[size]}`}
          >
            {/* Header */}
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-100 dark:border-slate-750 bg-white dark:bg-slate-850 px-6 py-4 flex-shrink-0">
              <h3 className="text-sm font-bold text-slate-800 tracking-tight">{title}</h3>
              <button 
                onClick={onClose}
                className="rounded-lg p-1 text-slate-450 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                title="Close"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 px-6 py-5">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default Modal;
