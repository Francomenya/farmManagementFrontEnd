import { api } from './client';
export const farmsApi = {
  list: (p) => api.get('/farms', p),
  get: (id) => api.get(`/farms/${id}`),
  create: (body) => api.post('/farms', body),
  update: (id, body) => api.put(`/farms/${id}`, body),
  team: (id, params) => api.get(`/farms/${id}/users`, params),
  assign: (id, user_id) => api.post(`/farms/${id}/users`, { user_id }),
  revoke: (id, user_id) => api.delete(`/farms/${id}/users/${user_id}`),
};
export const blocksApi = {
  list: (p) => api.get('/blocks', p),
  get: (id) => api.get(`/blocks/${id}`),
  create: (body) => api.post('/blocks', body),
  update: (id, body) => api.put(`/blocks/${id}`, body),
  remove: (id) => api.delete(`/blocks/${id}`),
};
export const seasonsApi = {
  list: (p) => api.get('/seasons', p),
  create: (body) => api.post('/seasons', body),
  update: (id, body) => api.put(`/seasons/${id}`, body),
};
