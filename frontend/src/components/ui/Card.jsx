import React from 'react';
import { motion } from 'framer-motion';

export const Card = ({ children, className = '', onClick }) => {
  return (
    <motion.div
      whileHover={onClick ? { y: -4, shadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' } : {}}
      onClick={onClick}
      className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow ${onClick ? 'cursor-pointer hover:border-brand-accent/50' : ''} ${className}`}
    >
      {children}
    </motion.div>
  );
};

export default Card;
