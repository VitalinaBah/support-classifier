const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const config = require('../../config.json');
const logger = require('../services/loggerService');

const DATA_PATH = path.resolve(__dirname, '../../', config.paths.trainingData);

// GET /api/data — отримати навчальні дані
router.get('/', (req, res) => {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      return res.status(404).json({ success: false, error: 'Файл навчальних даних не знайдено.' });
    }
    const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    const samples = raw.samples || raw;

    // Статистика по категоріям
    const stats = {};
    config.classifier.categories.forEach(cat => { stats[cat] = 0; });
    samples.forEach(s => {
      if (stats[s.category] !== undefined) stats[s.category]++;
    });

    res.json({
      success: true,
      data: {
        samples,
        total: samples.length,
        byCategory: stats,
        categories: raw.categories || null,
      },
    });
  } catch (err) {
    logger.error('Помилка читання навчальних даних', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/data/add — додати новий приклад
router.post('/add', (req, res) => {
  try {
    const { text, category } = req.body;

    if (!text || typeof text !== 'string' || text.trim().length < 5) {
      return res.status(400).json({ success: false, error: 'Текст занадто короткий (мінімум 5 символів).' });
    }
    if (!category || !config.classifier.categories.includes(category)) {
      return res.status(400).json({
        success: false,
        error: `Невірна категорія. Допустимі: ${config.classifier.categories.join(', ')}`,
      });
    }

    const raw = fs.existsSync(DATA_PATH)
      ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
      : { samples: [] };

    if (!Array.isArray(raw.samples)) raw.samples = raw;

    raw.samples.push({ text: text.trim(), category });
    fs.writeFileSync(DATA_PATH, JSON.stringify(raw, null, 2), 'utf8');

    logger.info('Додано новий навчальний приклад', { category, length: text.length });
    res.json({ success: true, message: 'Приклад успішно додано', total: raw.samples.length });
  } catch (err) {
    logger.error('Помилка додавання прикладу', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/data/:index — видалити приклад
router.delete('/:index', (req, res) => {
  try {
    const index = parseInt(req.params.index);
    if (isNaN(index)) {
      return res.status(400).json({ success: false, error: 'Невірний індекс.' });
    }

    const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    const samples = raw.samples || raw;

    if (index < 0 || index >= samples.length) {
      return res.status(400).json({ success: false, error: 'Індекс виходить за межі масиву.' });
    }

    samples.splice(index, 1);
    if (raw.samples) raw.samples = samples;
    fs.writeFileSync(DATA_PATH, JSON.stringify(raw.samples ? raw : samples, null, 2), 'utf8');

    logger.info('Видалено навчальний приклад', { index });
    res.json({ success: true, message: 'Приклад видалено', total: samples.length });
  } catch (err) {
    logger.error('Помилка видалення прикладу', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/data/config — конфігурація класифікатора
router.get('/config', (req, res) => {
  res.json({
    success: true,
    data: {
      version: config.app.version,
      name: config.app.name,
      categories: config.classifier.categories,
      categoryLabels: config.classifier.categoryLabels,
      categoryColors: config.classifier.categoryColors,
      minConfidence: config.classifier.minConfidence,
      ui: config.ui,
    },
  });
});

// PUT /api/data/config — оновити деякі налаштування
router.put('/config', (req, res) => {
  try {
    const allowed = ['minConfidence', 'ui'];
    const updates = req.body;
    let changed = false;

    if (updates.minConfidence !== undefined) {
      const val = parseFloat(updates.minConfidence);
      if (isNaN(val) || val < 0 || val > 1) {
        return res.status(400).json({ success: false, error: 'minConfidence має бути від 0 до 1.' });
      }
      config.classifier.minConfidence = val;
      changed = true;
    }
    if (updates.ui) {
      Object.assign(config.ui, updates.ui);
      changed = true;
    }

    if (changed) {
      const cfgPath = path.resolve(__dirname, '../../config.json');
      fs.writeFileSync(cfgPath, JSON.stringify(config, null, 2), 'utf8');
      logger.info('Конфігурацію оновлено', { updates });
    }

    res.json({ success: true, message: 'Конфігурацію збережено', data: config });
  } catch (err) {
    logger.error('Помилка оновлення конфігурації', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
