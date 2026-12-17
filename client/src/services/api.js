import axios from 'axios';
import { API_BASE_URL } from '../utils/env';

let csrfTokenMemory = '';

export const setCsrfToken = (token) => {
  if (typeof token === 'string') {
    csrfTokenMemory = token;
  }
};

const readCsrfFromCookie = () => {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|;\s*)csrfToken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
};

export const getCsrfToken = () => csrfTokenMemory || readCsrfFromCookie();

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const token = csrfTokenMemory || readCsrfFromCookie();
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const token = response?.data?.data?.csrfToken;
    if (token) {
      setCsrfToken(token);
    }
    return response;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const getApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.message === 'Network Error') {
    return 'Unable to connect to the server. Please check your connection.';
  }
  return error?.message || fallback;
};

export default api;
