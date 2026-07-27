import React from 'react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import { AlertCircle } from 'lucide-react';

export const ConfirmDialog = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = "Confirm Action", 
  message = "Are you sure you want to perform this action?",
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "danger"
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger mb-4">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h4 className="text-sm font-semibold text-slate-800 mb-2">{title}</h4>
        <p className="text-xs text-slate-500 mb-6">{message}</p>
        
        <div className="flex items-center gap-3 w-full">
          <Button 
            variant="outline" 
            onClick={onClose} 
            className="flex-1"
          >
            {cancelText}
          </Button>
          <Button 
            variant={variant} 
            onClick={() => { onConfirm(); onClose(); }} 
            className="flex-1"
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
