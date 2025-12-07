import axios from 'axios';
import { auth } from '@clerk/nextjs';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const apiClient = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// For client-side requests, get token from Clerk
apiClient.interceptors.request.use(async (config) => {
  // In client components, use auth() from @clerk/nextjs
  try {
    const { getToken } = await import('@clerk/nextjs');
    const token = await getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    // Fallback to localStorage for backward compatibility
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Handle errors
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Handle 401 - redirect to login
    if (error.response?.status === 401) {
      const { useRouter } = await import('next/navigation');
      const router = useRouter();
      router.push('/login');
    }

    // Handle 403 - show error
    if (error.response?.status === 403) {
      console.error('403 Error:', error.response?.data?.error);
    }

    return Promise.reject(error);
  }
);

export default apiClient;

