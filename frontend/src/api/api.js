import axios from 'axios';

const BASE_URL = '/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Interceptor для логування помилок
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const msg = error.response?.data?.error || error.message || 'Невідома помилка';
    return Promise.reject(new Error(msg));
  }
);

// ─── Класифікація ─────────────────────────────────────────────────────────────
export const classifyText = async (text) => {
  const res = await api.post('/classify', { text });
  return res.data;
};

export const classifyBatch = async (texts) => {
  const res = await api.post('/classify/batch', { texts });
  return res.data;
};

export const getHistory = async (limit = 100) => {
  const res = await api.get(`/classify/history?limit=${limit}`);
  return res.data;
};

export const clearHistory = async () => {
  const res = await api.delete('/classify/history');
  return res.data;
};

export const getStats = async () => {
  const res = await api.get('/classify/stats');
  return res.data;
};

// ─── Навчання ─────────────────────────────────────────────────────────────────
export const trainModel = async (samples = null) => {
  const body = samples ? { samples } : {};
  const res = await api.post('/train', body);
  return res.data;
};

export const getModelStatus = async () => {
  const res = await api.get('/train/status');
  return res.data;
};

export const getTopFeatures = async (n = 15) => {
  const res = await api.get(`/train/features?n=${n}`);
  return res.data;
};

// ─── Дані ─────────────────────────────────────────────────────────────────────
export const getTrainingData = async () => {
  const res = await api.get('/data');
  return res.data;
};

export const addTrainingSample = async (text, category) => {
  const res = await api.post('/data/add', { text, category });
  return res.data;
};

export const deleteTrainingSample = async (index) => {
  const res = await api.delete(`/data/${index}`);
  return res.data;
};

export const getConfig = async () => {
  const res = await api.get('/data/config');
  return res.data;
};

export const updateConfig = async (updates) => {
  const res = await api.put('/data/config', updates);
  return res.data;
};

// ─── Звіти ────────────────────────────────────────────────────────────────────
export const getReport = async () => {
  const res = await api.get('/report');
  return res.data;
};

export const getLogs = async (lines = 100) => {
  const res = await api.get(`/report/logs?lines=${lines}`);
  return res.data;
};

export const clearLogs = async () => {
  const res = await api.delete('/report/logs');
  return res.data;
};

// ─── Експорт даних (v2.0) ─────────────────────────────────────────────────────
// Завантажує файл напряму через браузер
export const downloadExport = (type, format = 'json') => {
  const url = `/api/export/${type}?format=${format}`;
  // Відкриваємо в новій вкладці — браузер запропонує "Зберегти як"
  const a = document.createElement('a');
  a.href = url;
  a.download = '';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export const listExports = async () => {
  const res = await api.get('/export/list');
  return res.data;
};

// ─── Пакетна класифікація з файлу (v2.0) ──────────────────────────────────────
export const classifyBatchFile = async (content, format, filename = null) => {
  const res = await api.post('/classify/batch-file', { content, format, filename });
  return res.data;
};

export default api;
