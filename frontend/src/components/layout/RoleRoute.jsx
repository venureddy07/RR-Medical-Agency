import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.js';

export const RoleRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  console.log('RoleRoute render:', {
    loading,
    user,
    role: user?.role,
    allowedRoles,
    pathname: location.pathname,
    token: !!localStorage.getItem('rrmedical_token')
  });

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-brand-light">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-accent border-t-transparent"></div>
      </div>
    );
  }

  const canReceiveDelegation = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(user?.role);
  const isDelegatedAdmin = allowedRoles.includes('ADMIN') && user?.admin_authority === 1 && canReceiveDelegation;

  if (!user || !user.role || (!allowedRoles.includes(user.role) && !isDelegatedAdmin)) {
    console.log('RoleRoute access denied:', { user, allowedRoles });
    if (user && user.role === 'USER') {
      return <Navigate to="/user/home" replace />;
    } else if (user && ['SUPER_ADMIN', 'ADMIN', 'ORDER_MANAGER', 'DELIVERY_MANAGER', 'INVENTORY_MANAGER', 'ACCOUNTS_MANAGER'].includes(user.role)) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default RoleRoute;
