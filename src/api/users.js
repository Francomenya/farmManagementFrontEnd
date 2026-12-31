import { api } from './client';
export const usersApi = {
  list: (p) => api.get('/users', p),
  get: (id) => api.get(`/users/${id}`),
  create: (body) => api.post('/users', body),
  update: (id, body) => api.put(`/users/${id}`, body),
  setStatus: (id, status, reason) => api.patch(`/users/${id}/status`, { status, ...(reason ? { reason } : {}) }),
  setRole: (id, role) => api.put(`/users/${id}/role`, { role }),
  resetPassword: (id) => api.post(`/users/${id}/reset-password`),
};
