import axios from 'axios';
import { API_BASE_URL } from '../utils/constants.js';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to inject Authorization token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('rrmedical_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle session expiration (401 errors)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('rrmedical_token');
      localStorage.removeItem('rrmedical_user');
      // Optional: redirect to login
      if (window.location.pathname !== '/login' && window.location.pathname !== '/' && window.location.pathname !== '/request-account') {
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
