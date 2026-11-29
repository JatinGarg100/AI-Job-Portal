import axios, { AxiosError } from 'axios';

const TOKEN_KEY = 'token';
const USER_KEY = 'auth_user';

export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:5000/api';

/**
 * Shared Axios instance.
 * - Base URL points to the Express server (configurable via VITE_API_URL).
 * - Request interceptor attaches "Authorization: Bearer <token>" from localStorage.
 * - Response interceptor handles network connection issues, 401 token expiry,
 *   and preserves backend error messages for clear UI presentation.
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; success?: boolean }>) => {
    // 1. Network / Connection errors (server not running or port blocked)
    if (!error.response) {
      const isConnectionRefused =
        error.code === 'ERR_NETWORK' ||
        error.code === 'ECONNREFUSED' ||
        error.message?.includes('Network Error');

      if (isConnectionRefused) {
        console.warn(
          `[API] Connection failed to ${API_BASE_URL}. Verify that the backend server is running on http://localhost:5000.`
        );
        error.message = `Unable to connect to the backend server. Please verify the backend is running on ${API_BASE_URL}.`;
      }
      return Promise.reject(error);
    }

    // 2. Authentication errors (401: Token expired or invalid)
    if (error.response.status === 401) {
      const url = error.config?.url ?? '';
      // Don't auto-clear on /auth/login or /auth/google failure (user entered wrong password)
      if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
        console.warn('[API] 401 Unauthorized — session token has expired or is invalid.');
        // Clean up stale token
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        // Dispatch custom event for AuthContext to sync
        window.dispatchEvent(new CustomEvent('auth:expired'));
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Extracts a clear, user-friendly error message from an API call error.
 * Prioritizes backend response messages, network hints, and sensible fallbacks.
 */
export function formatApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    // Server responded with an error message
    if (err.response?.data?.message) {
      return err.response.data.message;
    }
    // Network connectivity problem
    if (!err.response) {
      return `Backend connection error: Could not reach the server at ${API_BASE_URL}. Ensure 'npm --prefix server run dev' is running.`;
    }
    // Specific HTTP status codes
    if (err.response.status === 401) {
      return 'Your session has expired. Please sign in again to continue.';
    }
    if (err.response.status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (err.response.status === 404) {
      return 'The requested resource was not found.';
    }
    if (err.response.status >= 500) {
      return 'The server encountered an error processing your request. Please try again later.';
    }
  }

  if (err instanceof Error && err.message) {
    return err.message;
  }

  return fallback;
}

export default api;
