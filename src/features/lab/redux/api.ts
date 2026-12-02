import axios, { AxiosError } from 'axios';

/**
 * Axios usage patterns (INT252 Unit V): one configured instance with a base
 * URL, a timeout, a default header, and a response interceptor that turns
 * every failure into a plain Error with the server's message.
 */
export const labApi = axios.create({
  baseURL: '/api/lab',
  timeout: 8000,
  headers: { Accept: 'application/json', 'X-Requested-With': 'FurnitureOps-Lab' },
});

labApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string }>) => {
    const message =
      error.response?.data?.error ??
      (error.code === 'ECONNABORTED' ? 'The request timed out' : error.message || 'Network error');
    return Promise.reject(new Error(message));
  },
);
