const express = require('express');
const router = express.Router();
const { classify, loadHistory, clearHistory, getStats } = require('../services/modelService');
const logger = require('../services/loggerService');
const config = require('../../config.json');

// POST /api/classify — класифікація одного тексту
router.post('/', (req, res) => {
  try {
    const { text } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Поле "text" обов\'язкове та має бути рядком.',
      });
    }

    const trimmed = text.trim();
    if (trimmed.length < 5) {
      return res.status(400).json({
        success: false,
        error: 'Текст занадто короткий (мінімум 5 символів).',
      });
    }
    if (trimmed.length > 2000) {
      return res.status(400).json({
        success: false,
        error: 'Текст занадто довгий (максимум 2000 символів).',
      });
    }

    logger.info('Класифікація тексту', { length: trimmed.length });

    const result = classify(trimmed);
    const categoryLabels = config.classifier.categoryLabels;
    const categoryColors = config.classifier.categoryColors;

    const minConf = config.classifier.minConfidence;
    const lowConfidence = result.confidence < minConf;

    res.json({
      success: true,
      data: {
        ...result,
        categoryLabel: categoryLabels[result.category] || result.category,
        categoryColor: categoryColors[result.category] || '#888',
        lowConfidence,
        probabilitiesLabeled: Object.entries(result.probabilities).map(([cat, prob]) => ({
          category: cat,
          label: categoryLabels[cat] || cat,
          probability: prob,
          color: categoryColors[cat] || '#888',
        })),
      },
    });
  } catch (err) {
    logger.error('Помилка класифікації', { error: err.message });
    const isModelError = err.message.includes('не навчена') || err.message.includes('not trained');
    res.status(isModelError ? 503 : 500).json({
      success: false,
      error: err.message,
    });
  }
});

// POST /api/classify/batch — класифікація кількох текстів
router.post('/batch', (req, res) => {
  try {
    const { texts } = req.body;

    if (!Array.isArray(texts) || texts.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Поле "texts" має бути непорожнім масивом.',
      });
    }
    if (texts.length > 50) {
      return res.status(400).json({
        success: false,
        error: 'Максимум 50 текстів за один запит.',
      });
    }

    const results = texts.map((text, idx) => {
      try {
        if (!text || text.trim().length < 5) {
          return { index: idx, error: 'Текст занадто короткий', text };
        }
        if (text.trim().length > 2000) {
          return { index: idx, error: 'Текст занадто довгий (максимум 2000 символів)', text };
        }
        const result = classify(text.trim());
        return { index: idx, text, ...result, success: true };
      } catch (e) {
        return { index: idx, text, error: e.message, success: false };
      }
    });

    const successful = results.filter(r => r.success);
    logger.info('Пакетна класифікація', {
      total: texts.length,
      successful: successful.length,
    });

    res.json({
      success: true,
      data: {
        results,
        total: texts.length,
        successful: successful.length,
        failed: texts.length - successful.length,
      },
    });
  } catch (err) {
    logger.error('Помилка пакетної класифікації', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/classify/history — історія класифікацій
router.get('/history', (req, res) => {
  try {
    const rawLimit = parseInt(req.query.limit);
    const limit = (!isNaN(rawLimit) && rawLimit > 0) ? Math.min(rawLimit, 500) : 100;
    const history = loadHistory();
    res.json({
      success: true,
      data: history.slice(-limit).reverse(),
      total: history.length,
    });
  } catch (err) {
    logger.error('Помилка завантаження історії', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/classify/history — очистити історію
router.delete('/history', (req, res) => {
  try {
    clearHistory();
    res.json({ success: true, message: 'Історію очищено' });
  } catch (err) {
    logger.error('Помилка очищення історії', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/classify/stats — статистика класифікацій
router.get('/stats', (req, res) => {
  try {
    const stats = getStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    logger.error('Помилка отримання статистики', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
