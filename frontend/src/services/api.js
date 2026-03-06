import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor — attach access token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) throw new Error('No refresh token');

        const { data } = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken });
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('refreshToken', data.refreshToken);

        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(originalRequest);
      } catch {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  refreshToken: (token) => api.post('/auth/refresh-token', { refreshToken: token }),
};

// Users
export const usersAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  getSubscription: () => api.get('/users/subscription'),
  changePassword: (data) => api.put('/users/change-password', data),
};

// Connected Accounts
export const accountsAPI = {
  list: () => api.get('/accounts'),
  connect: (data) => api.post('/accounts/connect', data),
  disconnect: (id) => api.delete(`/accounts/${id}`),
  getMetaOAuthUrl: () => api.get('/accounts/meta/oauth-url'),
};

// Service Areas
export const serviceAreasAPI = {
  list: () => api.get('/service-areas'),
  get: (id) => api.get(`/service-areas/${id}`),
  create: (data) => api.post('/service-areas', data),
  update: (id, data) => api.put(`/service-areas/${id}`, data),
  delete: (id) => api.delete(`/service-areas/${id}`),
  getStorms: (id, params) => api.get(`/service-areas/${id}/storms`, { params }),
};

// Storms
export const stormsAPI = {
  list: (params) => api.get('/storms', { params }),
  get: (id) => api.get(`/storms/${id}`),
  generateAd: (id, options) => api.post(`/storms/${id}/generate-ad`, options),
};

// Ads
export const adsAPI = {
  list: (params) => api.get('/ads', { params }),
  get: (id) => api.get(`/ads/${id}`),
  generateImage: (id) => api.post(`/ads/${id}/generate-image`),
  preview: (id) => api.post(`/ads/${id}/preview`),
  publish: (id, data) => api.post(`/ads/${id}/publish`, data),
  update: (id, data) => api.put(`/ads/${id}`, data),
};

// Campaigns
export const campaignsAPI = {
  list: (params) => api.get('/campaigns', { params }),
  get: (id) => api.get(`/campaigns/${id}`),
  pause: (id) => api.post(`/campaigns/${id}/pause`),
  resume: (id) => api.post(`/campaigns/${id}/resume`),
  activate: (id) => api.post(`/campaigns/${id}/activate`),
};

// Metrics
export const metricsAPI = {
  aggregated: (params) => api.get('/metrics/aggregated', { params }),
  byCampaign: () => api.get('/metrics/by-campaign'),
  byAd: () => api.get('/metrics/by-ad'),
};

// Admin
export const adminAPI = {
  // Users
  listUsers: (params) => api.get('/admin/users', { params }),
  getUser: (id) => api.get(`/admin/users/${id}`),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  suspendUser: (id, reason) => api.post(`/admin/users/${id}/suspend`, { reason }),
  unsuspendUser: (id) => api.post(`/admin/users/${id}/unsuspend`),
  impersonateUser: (id) => api.post(`/admin/users/${id}/impersonate`),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  // Settings
  getSettings: () => api.get('/admin/settings'),
  updateSettings: (settings) => api.put('/admin/settings', { settings }),
  updateSetting: (key, value) => api.put(`/admin/settings/${key}`, { value }),
  getActivityLog: (params) => api.get('/admin/settings/activity-log', { params }),
  // Metrics
  getOverview: () => api.get('/admin/metrics/overview'),
  getSignups: (params) => api.get('/admin/metrics/signups', { params }),
  getStormMetrics: () => api.get('/admin/metrics/storms'),
};

// Stripe
export const stripeAPI = {
  createCheckout: (tier) => api.post('/stripe/create-checkout', { tier }),
  createPortal: () => api.post('/stripe/create-portal'),
};

export default api;
