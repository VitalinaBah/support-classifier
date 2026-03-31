const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const config = require('../../config.json');
const { trainModel, getModelStatus, getTopFeatures } = require('../services/modelService');
const logger = require('../services/loggerService');

const DATA_PATH = path.resolve(__dirname, '../../', config.paths.trainingData);

// GET /api/train/status — статус моделі
router.get('/status', (req, res) => {
  try {
    const status = getModelStatus();
    res.json({ success: true, data: status });
  } catch (err) {
    logger.error('Помилка отримання статусу моделі', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/train — навчання моделі
router.post('/', (req, res) => {
  try {
    let samples = req.body.samples;

    // Якщо зразки не передані — завантажуємо з файлу
    if (!samples || !Array.isArray(samples) || samples.length === 0) {
      if (!fs.existsSync(DATA_PATH)) {
        return res.status(400).json({
          success: false,
          error: 'Не передано навчальні зразки та файл даних не знайдено.',
        });
      }
      const rawData = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
      samples = rawData.samples || rawData;
    }

    // Валідація
    const valid = samples.filter(s =>
      s && typeof s.text === 'string' && s.text.trim().length > 5 &&
      typeof s.category === 'string' && s.category.trim().length > 0
    );

    if (valid.length < 6) {
      return res.status(400).json({
        success: false,
        error: `Недостатньо валідних прикладів: ${valid.length} (мінімум 6).`,
      });
    }

    logger.info('Запит на навчання', { samplesCount: valid.length });

    const result = trainModel(valid);
    const features = getTopFeatures(15);

    res.json({
      success: true,
      data: {
        ...result,
        topFeatures: features,
        samplesUsed: valid.length,
      },
    });
  } catch (err) {
    logger.error('Помилка навчання', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/train/features — топ ознаки
router.get('/features', (req, res) => {
  try {
    const n = parseInt(req.query.n) || 15;
    const features = getTopFeatures(n);
    if (!features || Object.keys(features).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Модель не навчена. Спочатку виконайте навчання.',
      });
    }
    res.json({ success: true, data: features });
  } catch (err) {
    logger.error('Помилка отримання ознак', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
