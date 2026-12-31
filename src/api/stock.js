import { api } from './client';

export const harvestApi = {
  list: (p) => api.get('/harvests', p),
  get: (id) => api.get(`/harvests/${id}`),
  create: (b) => api.post('/harvests', b),
  update: (id, b) => api.put(`/harvests/${id}`, b),
  remove: (id) => api.delete(`/harvests/${id}`),
  sales: (id, p) => api.get(`/harvests/${id}/sales`, p),
  addSale: (id, b) => api.post(`/harvests/${id}/sales`, b),
  payment: (id, saleId, b) => api.patch(`/harvests/${id}/sales/${saleId}/payment`, b),
  cancelSale: (id, saleId) => api.delete(`/harvests/${id}/sales/${saleId}`),
};

export const inventoryApi = {
  summary: (p) => api.get('/inventory/stock-summary', p),
  categories: () => api.get('/inventory/categories'),
  items: (p) => api.get('/inventory/items', p),
  item: (id) => api.get(`/inventory/items/${id}`),
  createItem: (b) => api.post('/inventory/items', b),
  updateItem: (id, b) => api.put(`/inventory/items/${id}`, b),
  history: (id, p) => api.get(`/inventory/items/${id}/history`, p),
  transactions: (p) => api.get('/inventory/transactions', p),
  record: (b) => api.post('/inventory/transactions', b),
  suppliers: (p) => api.get('/inventory/suppliers', p),
  createSupplier: (b) => api.post('/inventory/suppliers', b),
  updateSupplier: (id, b) => api.put(`/inventory/suppliers/${id}`, b),
  removeSupplier: (id) => api.delete(`/inventory/suppliers/${id}`),
  lowStock: (p) => api.get('/inventory/low-stock', p),
  expiring: (p) => api.get('/inventory/expiring', p),
};

export const financeApi = {
  expenseCategories: () => api.get('/expense-categories'),
  expenses: (p) => api.get('/expenses', p),
  createExpense: (b) => api.post('/expenses', b),
  updateExpense: (id, b) => api.put(`/expenses/${id}`, b),
  removeExpense: (id) => api.delete(`/expenses/${id}`),
  revenue: (p) => api.get('/revenue', p),
  createRevenue: (b) => api.post('/revenue', b),
  summary: (p) => api.get('/financial/summary', p),
  cropProfitability: (p) => api.get('/financial/crop-profitability', p),
};
