import { api } from './client';

export const cropsApi = {
  list: (p) => api.get('/crops', p),
  get: (id) => api.get(`/crops/${id}`),
  create: (b) => api.post('/crops', b),
  update: (id, b) => api.put(`/crops/${id}`, b),
  varieties: (id) => api.get(`/crops/${id}/varieties`),
  addVariety: (id, b) => api.post(`/crops/${id}/varieties`, b),
  stages: (id) => api.get(`/crops/${id}/growth-stages`),
  addStage: (id, b) => api.post(`/crops/${id}/growth-stages`, b),
};

export const cyclesApi = {
  list: (p) => api.get('/crop-cycles', p),
  get: (id) => api.get(`/crop-cycles/${id}`),
  create: (b) => api.post('/crop-cycles', b),
  update: (id, b) => api.put(`/crop-cycles/${id}`, b),
  setStatus: (id, body) => api.patch(`/crop-cycles/${id}/status`, body),
  stages: (id) => api.get(`/crop-cycles/${id}/growth-stages`),
  stageLogs: (id, p) => api.get(`/crop-cycles/${id}/stage-logs`, p),
  addStageLog: (id, b) => api.post(`/crop-cycles/${id}/stage-logs`, b),
  observations: (id) => api.get(`/crop-cycles/${id}/observations`),
  addObservation: (id, b) => api.post(`/crop-cycles/${id}/observations`, b),
};

export const productionApi = {
  activityTypes: () => api.get('/activity-types'),
  list: (p) => api.get('/production-records', p),
  get: (id) => api.get(`/production-records/${id}`),
  create: (b) => api.post('/production-records', b),
  update: (id, b) => api.put(`/production-records/${id}`, b),
  remove: (id) => api.delete(`/production-records/${id}`),
  submit: (id) => api.post(`/production-records/${id}/submit`),
  approve: (id, comment) => api.post(`/production-records/${id}/approve`, comment ? { comment } : {}),
  reject: (id, reason) => api.post(`/production-records/${id}/reject`, { reason }),
};

export const inventoryLookupApi = {
  // Read-only picker (name, unit, quantity; no costs). Works for agronomists, who cannot open the inventory screens.
  items: (p) => api.get('/inventory/lookup', p),
};
