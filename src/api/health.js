import { api } from './client';

export const weatherApi = {
  current: (farmId) => api.get(`/weather/current/${farmId}`),
  forecast: (farmId, days = 7) => api.get(`/weather/forecast/${farmId}`, { days }),
  history: (farmId, p) => api.get(`/weather/history/${farmId}`, p),
  alerts: (farmId, p) => api.get(`/weather/alerts/${farmId}`, p),
  refresh: (farmId, historyDays) => api.post(`/weather/refresh/${farmId}${historyDays ? `?history_days=${historyDays}` : ''}`, {}),
};

export const healthApi = {
  pests: (p) => api.get('/pests', p),
  diseases: (p) => api.get('/diseases', p),
  pest: (id) => api.get(`/pests/${id}`),
  disease: (id) => api.get(`/diseases/${id}`),
  scouting: (p) => api.get('/scouting', p),
  scoutingGet: (id) => api.get(`/scouting/${id}`),
  createScouting: (b) => api.post('/scouting', b),
  updateScouting: (id, b) => api.put(`/scouting/${id}`, b),
  treatments: (p) => api.get('/treatments', p),
  createTreatment: (b) => api.post('/treatments', b),
  products: (p) => api.get('/pesticide-products', p),
  stageAdvisories: (cropId, stageId, p) => api.get(`/crops/${cropId}/stage-advisories/${stageId}`, p),
};

export const tasksApi = {
  list: (p) => api.get('/tasks', p),
  create: (b) => api.post('/tasks', b),
  update: (id, b) => api.put(`/tasks/${id}`, b),
  status: (id, b) => api.patch(`/tasks/${id}/status`, b),
  remove: (id) => api.delete(`/tasks/${id}`),
};

export const calendarApi = {
  list: (p) => api.get('/calendar', p),
  overdue: (p) => api.get('/calendar/overdue', p),
  upcoming: (p) => api.get('/calendar/upcoming', p),
  create: (b) => api.post('/calendar/events', b),
  update: (id, b) => api.put(`/calendar/events/${id}`, b),
  status: (id, b) => api.patch(`/calendar/events/${id}/status`, b),
  remove: (id) => api.delete(`/calendar/events/${id}`),
};
