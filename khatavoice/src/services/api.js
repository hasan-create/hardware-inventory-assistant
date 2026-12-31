import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

export function getApiErrorMessage(err) {
  return (
    err?.response?.data?.error ||
    err?.message ||
    'Something went wrong communicating with the server.'
  );
}

// Inventory & dashboard summary
export const fetchInventoryOverview = async () => {
  const { data } = await api.get('/inventory');
  return data;
};

// Products CRUD
export const fetchProducts = async ({ search = '', category = '' } = {}) => {
  const params = {};
  if (search) params.search = search;
  if (category && category !== 'ALL') params.category = category;
  const { data } = await api.get('/products', { params });
  return data.products || [];
};

export const createProduct = async (payload) => {
  const { data } = await api.post('/products', payload);
  return data.product;
};

export const updateProduct = async (id, payload) => {
  const { data } = await api.put(`/products/${id}`, payload);
  return data.product;
};

export const deleteProduct = async (id) => {
  const { data } = await api.delete(`/products/${id}`);
  return data;
};

// CSV import (supports dry-run validation preview and multipart upload)
export const previewCsvImport = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post('/products/import?dryRun=true', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const commitCsvImport = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post('/products/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

// Transactions
export const fetchTransactions = async ({ type = 'ALL', limit = 200 } = {}) => {
  const params = { limit };
  if (type === 'SALE' || type === 'PURCHASE') params.type = type;
  const { data } = await api.get('/transactions', { params });
  return data.transactions || [];
};

export const createTransaction = async (payload) => {
  const { data } = await api.post('/transactions', payload);
  return data;
};

// Voice natural-language parser (server-side Gemini)
export const parseVoiceWithAI = async (transcript, alternatives = []) => {
  const { data } = await api.post('/parse-transaction', {
    transcript,
    alternatives: Array.isArray(alternatives) ? alternatives : [],
  });
  return data.entries || [];
};
