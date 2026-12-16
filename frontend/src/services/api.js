import axios from 'axios';
const configuredOrigin = import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:4000';
const apiBaseURL = `${configuredOrigin.replace(/\/$/, '')}/api/v1`;
const TOKEN_KEY = 'inu-campserve.access-token';
export const tokenStore = {
    get: () => sessionStorage.getItem(TOKEN_KEY),
    set: (token) => sessionStorage.setItem(TOKEN_KEY, token),
    clear: () => sessionStorage.removeItem(TOKEN_KEY),
};
export const api = axios.create({
    baseURL: apiBaseURL,
    headers: { 'Content-Type': 'application/json' },
    timeout: 15000,
});
api.interceptors.request.use((config) => {
    const token = tokenStore.get();
    if (token)
        config.headers.Authorization = `Bearer ${token}`;
    return config;
});
api.interceptors.response.use((response) => response, (error) => {
    if (error.response?.status === 401 && tokenStore.get()) {
        tokenStore.clear();
        window.dispatchEvent(new Event('inu-campserve:unauthorized'));
    }
    return Promise.reject(error);
});
export function getApiErrorMessage(error) {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data;
        if (data?.error?.message)
            return data.error.message;
        if (error.code === 'ECONNABORTED')
            return 'The server took too long to respond. Try again.';
        if (!error.response)
            return 'Cannot reach the CampServe server. Check that the backend is running.';
    }
    return 'An unexpected error occurred. Please try again.';
}
