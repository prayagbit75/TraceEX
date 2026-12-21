import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_STORAGE_KEY = 'traceex_access_token';
const REFRESH_STORAGE_KEY = 'traceex_refresh_token';

export const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);

export const setStoredSession = (session) => {
  if (session?.access_token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, session.access_token);
  }
  if (session?.refresh_token) {
    localStorage.setItem(REFRESH_STORAGE_KEY, session.refresh_token);
  }
};

export const clearStoredSession = () => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(REFRESH_STORAGE_KEY);
};

let onUnauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorizedHandler = fn;
};

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Attach Supabase access token to every outgoing API request
api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthCredentialCall =
      url.includes('/auth/login') ||
      url.includes('/auth/verify-otp') ||
      url.includes('/auth/google/callback');

    const isAuthCallback =
      typeof window !== 'undefined' && window.location.pathname === '/auth/callback';

    if (status === 401 && !isAuthCredentialCall && !isAuthCallback && getStoredToken()) {
      clearStoredSession();
      if (onUnauthorizedHandler) {
        onUnauthorizedHandler();
      }
    }
    return Promise.reject(error);
  }
);

export const getApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  return error?.response?.data?.message || fallback;
};

export default api;
