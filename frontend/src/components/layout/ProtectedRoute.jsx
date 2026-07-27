import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from "../../hooks/useAuth.js";

export const ProtectedRoute = ({ children }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  console.log('ProtectedRoute render:', {
    loading,
    isAuthenticated,
    user,
    role: user?.role,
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

  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

export default ProtectedRoute;
