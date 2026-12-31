import { api } from './client';
const g = (name) => (params) => api.get(`/dashboard/${name}`, params);
export const dashboardApi = {
  overview: g('overview'), production: g('production'), inventory: g('inventory'),
  financial: g('financial'), harvest: g('harvest'), cropPerformance: g('crop-performance'),
  weather: g('weather'), cropHealth: g('crop-health'),
};

export const reportsApi = {
  catalogue: () => api.get('/reports'),
  run: (name, params) => api.get(`/reports/${name}`, { ...params, format: 'json' }),
};
