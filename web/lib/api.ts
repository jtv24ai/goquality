import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  // For client-side requests, try to get Clerk token
  if (typeof window !== 'undefined') {
    try {
      const { useAuth } = await import('@clerk/nextjs');
      // Note: This won't work in interceptors, need to get token at call site
      // For now, fallback to localStorage
      const token = localStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      // Fallback to localStorage token
      const token = localStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
  }
  return config;
});

// Handle token refresh on 401 and handle 403 errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Handle 401 - try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/api/auth/refresh`, {
            refreshToken,
          });

          const { accessToken } = response.data.data;
          localStorage.setItem('accessToken', accessToken);

          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    // Handle 403 - Invalid/expired token or insufficient permissions
    if (error.response?.status === 403) {
      const errorMessage = error.response?.data?.error || 'Access denied';
      
      // If it's an invalid/expired token, redirect to login
      if (errorMessage.includes('Invalid or expired token')) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(error);
      }
      
      // For other 403 errors, show a more helpful error message
      console.error('403 Error:', errorMessage);
    }

    // Handle network errors (server not running, CORS, etc.)
    if (!error.response) {
      const isNetworkError = error.code === 'ECONNREFUSED' || error.code === 'ERR_NETWORK' || error.message?.includes('Network Error');
      
      if (isNetworkError) {
        const errorMessage = `Cannot connect to server at ${API_URL}. Please ensure the backend server is running.`;
        console.error('Network Error:', errorMessage);
        
        // Create a more user-friendly error
        const networkError = new Error(errorMessage);
        (networkError as any).isNetworkError = true;
        (networkError as any).apiUrl = API_URL;
        return Promise.reject(networkError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

