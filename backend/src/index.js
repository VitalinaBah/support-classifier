const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('../config.json');
const logger = require('./services/loggerService');

const trainRoutes = require('./routes/trainRoutes');
const classifyRoutes = require('./routes/classifyRoutes');
const reportRoutes = require('./routes/reportRoutes');
const dataRoutes = require('./routes/dataRoutes');

const app = express();

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Логування запитів ────────────────────────────────────────────────────────
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`);
  next();
});

// ─── Маршрути ─────────────────────────────────────────────────────────────────
app.use('/api/train', trainRoutes);
app.use('/api/classify', classifyRoutes);
app.use('/api/report', reportRoutes);
app.use('/api/data', dataRoutes);

// ─── Загальна інформація ──────────────────────────────────────────────────────
app.get('/api', (req, res) => {
  res.json({
    name: config.app.name,
    version: config.app.version,
    description: config.app.description,
    endpoints: {
      'POST /api/classify': 'Класифікувати текст',
      'POST /api/classify/batch': 'Пакетна класифікація',
      'GET /api/classify/history': 'Історія класифікацій',
      'GET /api/classify/stats': 'Статистика',
      'POST /api/train': 'Навчити модель',
      'GET /api/train/status': 'Статус моделі',
      'GET /api/train/features': 'Топ ознаки',
      'GET /api/report': 'Повний звіт',
      'GET /api/report/logs': 'Логи',
      'GET /api/data': 'Навчальні дані',
      'POST /api/data/add': 'Додати приклад',
      'GET /api/data/config': 'Конфігурація',
      'PUT /api/data/config': 'Оновити конфігурацію',
    },
  });
});

// ─── Обробка помилок ──────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: `Маршрут ${req.url} не знайдено.` });
});

app.use((err, req, res, next) => {
  logger.error('Неопрацьована помилка сервера', { error: err.message, stack: err.stack });
  res.status(500).json({ success: false, error: 'Внутрішня помилка сервера.' });
});

// ─── Запуск сервера ───────────────────────────────────────────────────────────
const PORT = process.env.PORT || config.server.port;
const HOST = process.env.HOST || config.server.host;

app.listen(PORT, HOST, () => {
  logger.info(`Сервер запущено на http://${HOST}:${PORT}`);
  logger.info(`Додаток: ${config.app.name} v${config.app.version}`);
  console.log(`\n🚀 Support Classifier Backend запущено`);
  console.log(`   URL: http://${HOST}:${PORT}/api`);
  console.log(`   Версія: ${config.app.version}\n`);
});

// ─── Graceful shutdown ────────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  logger.info('Отримано SIGTERM, зупиняємо сервер...');
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  logger.error('Неперехоплений виняток', { error: err.message, stack: err.stack });
  process.exit(1);
});

module.exports = app;
