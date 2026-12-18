import axios from 'axios';

const configuredOrigin =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:4000';
const apiBaseURL = `${configuredOrigin.replace(/\/$/, '')}/api/v1`;
const TOKEN_KEY = 'inu-campserve.access-token';

export const tokenStore = {
  get: () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      if (token) {
        sessionStorage.setItem(TOKEN_KEY, token);
      } else {
        sessionStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      // Ignore storage quota/privacy restrictions.
    }
  },
  clear: () => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Ignore storage quota/privacy restrictions.
    }
  },
};

export const api = axios.create({
  baseURL: apiBaseURL,
  // Content-Type is intentionally not set globally: axios uses JSON for plain
  // objects and multipart/form-data (with boundary) for FormData uploads.
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function isAuthEntryRequest(url = '') {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/forgot-password') ||
    url.includes('/auth/reset-password')
  );
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error?.config?.url ?? '';
    if (
      error?.response?.status === 401 &&
      tokenStore.get() &&
      !isAuthEntryRequest(requestUrl)
    ) {
      tokenStore.clear();
      window.dispatchEvent(new Event('inu-campserve:unauthorized'));
    }
    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error) {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return 'Request was cancelled.';
    }
    const data = error.response?.data;
    if (typeof data?.error?.message === 'string' && data.error.message.trim()) {
      return data.error.message;
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message;
    }
    if (error.code === 'ECONNABORTED') {
      return 'The server took too long to respond. Try again.';
    }
    if (!error.response) {
      return 'Cannot reach the CampServe server. Check that the backend is running.';
    }
  }
  return 'An unexpected error occurred. Please try again.';
}