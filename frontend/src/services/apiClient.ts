import axios from 'axios';


export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ??
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');


export const API_PREFIX = `${API_BASE_URL}/api`;


export const apiClient = axios.create({
  baseURL: API_PREFIX,
  timeout: 600000,
});


// ============================================================
// REQUEST INTERCEPTOR
// ============================================================

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(
      'aiva_access_token'
    );

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  }
);


// ============================================================
// RESPONSE INTERCEPTOR
// ============================================================

apiClient.interceptors.response.use(
  (response) => response,

  (error) => {
    const message =
      error.response?.data?.detail ||
      error.message ||
      'Unable to reach the AIVA backend.';

    return Promise.reject(
      new Error(message)
    );
  }
);