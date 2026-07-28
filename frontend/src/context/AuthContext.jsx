import React, { createContext, useState, useEffect } from 'react';
import authService from '../services/authService.js';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeAuth = async () => {
      const token = localStorage.getItem('rrmedical_token');
      const savedUser = localStorage.getItem('rrmedical_user');
      
      if (token && savedUser) {
        setUser(JSON.parse(savedUser));
        // Verify token with a fresh profile request in background
       try {
  const data = await authService.getMe();
  localStorage.setItem('rrmedical_user', JSON.stringify(data.user));
  setUser(data.user);
} catch (error) {
  console.error("Token verification failed:", error);
  // logout(); // Temporarily disabled for debugging
}
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  const login = async (emailOrBusinessId, password) => {
    setLoading(true);
    try {
      const data = await authService.login(emailOrBusinessId, password);
      localStorage.setItem('rrmedical_token', data.token);
      localStorage.setItem('rrmedical_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('rrmedical_token');
    localStorage.removeItem('rrmedical_user');
    setUser(null);
  };

  const updateUserProfile = (updatedUser) => {
    localStorage.setItem('rrmedical_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  return (
   return (
  <AuthContext.Provider
    value={{
      user,
      loading,
      login,
      logout,
      updateUserProfile,
      isAuthenticated: !!localStorage.getItem('rrmedical_token')
    }}
  >
    {children}
  </AuthContext.Provider>
);
};
export default AuthContext;
