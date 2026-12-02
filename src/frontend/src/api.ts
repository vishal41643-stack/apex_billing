import axios from 'axios';

export const API_BASE_URL = 'http://localhost:4000/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('apex_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const terminalId = localStorage.getItem('apex_terminal_id');
  if (terminalId) {
    config.headers['x-terminal-id'] = terminalId;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/login')) {
      localStorage.removeItem('apex_access_token');
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);
