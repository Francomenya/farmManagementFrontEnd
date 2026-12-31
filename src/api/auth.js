import { api } from './client';

const anon = { skipAuth: true, skipAuthRefresh: true };

export const authApi = {
  login: (identifier, password) => api.post('/auth/login', { identifier, password }, anon),
  logout: (refresh_token) => api.post('/auth/logout', refresh_token ? { refresh_token } : {}, { skipAuthRefresh: true }),
  profile: () => api.get('/auth/profile'),
  updateProfile: (body) => api.put('/auth/profile', body),
  uploadPhoto: (file) => api.upload('/auth/profile/photo', 'photo', file),
  changePassword: (current_password, new_password) =>
    api.put('/auth/change-password', { current_password, new_password }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }, anon),
  resetPassword: (token, new_password) => api.post('/auth/reset-password', { token, new_password }, anon),
};
