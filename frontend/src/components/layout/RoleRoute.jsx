import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.js';
import AccessDeniedPage from '../../pages/admin/AccessDeniedPage.jsx';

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

  if (!user || !user.role) {
    return <Navigate to="/login" replace />;
  }

  const canReceiveDelegation = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(user?.role);
  const isDelegatedAdmin = allowedRoles.includes('ADMIN') && user?.admin_authority === 1 && canReceiveDelegation;

  const hasAllowedRole = allowedRoles.includes(user.role) || 
                         (user.secondary_role && allowedRoles.includes(user.secondary_role));

  if (!hasAllowedRole && !isDelegatedAdmin) {
    console.log('RoleRoute access denied (403):', { user, allowedRoles });
    if (user.role === 'USER') {
      return <Navigate to="/user/home" replace />;
    }
    return <AccessDeniedPage />;
  }

  return children;
};

export default RoleRoute;
