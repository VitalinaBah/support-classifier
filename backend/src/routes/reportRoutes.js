const express = require('express');
const router = express.Router();
const { loadHistory, getModelStatus, getStats, getTopFeatures } = require('../services/modelService');
const logger = require('../services/loggerService');
const config = require('../../config.json');

// GET /api/report — повний звіт
router.get('/', (req, res) => {
  try {
    const history = loadHistory();
    const status = getModelStatus();
    const stats = getStats();
    const features = getTopFeatures(10);

    // Розподіл по категоріям
    const categoryDist = {};
    config.classifier.categories.forEach(cat => { categoryDist[cat] = 0; });
    history.forEach(e => {
      if (categoryDist[e.category] !== undefined) categoryDist[e.category]++;
    });

    // Розподіл по впевненості
    const confidenceRanges = {
      'Висока (≥80%)': 0,
      'Середня (50–79%)': 0,
      'Низька (<50%)': 0,
    };
    history.forEach(e => {
      const c = e.confidence || 0;
      if (c >= 0.8) confidenceRanges['Висока (≥80%)']++;
      else if (c >= 0.5) confidenceRanges['Середня (50–79%)']++;
      else confidenceRanges['Низька (<50%)']++;
    });

    // Часова шкала (по днях, останні 14 днів)
    const timeline = buildTimeline(history, 14);

    // Середня впевненість по категорії
    const avgConfByCategory = {};
    const confSumByCategory = {};
    const countByCategory = {};
    config.classifier.categories.forEach(cat => {
      confSumByCategory[cat] = 0;
      countByCategory[cat] = 0;
    });
    history.forEach(e => {
      if (confSumByCategory[e.category] !== undefined) {
        confSumByCategory[e.category] += e.confidence || 0;
        countByCategory[e.category]++;
      }
    });
    config.classifier.categories.forEach(cat => {
      avgConfByCategory[cat] = countByCategory[cat] > 0
        ? parseFloat((confSumByCategory[cat] / countByCategory[cat]).toFixed(4))
        : 0;
    });

    res.json({
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        modelStatus: status,
        stats,
        categoryDistribution: categoryDist,
        confidenceRanges,
        avgConfidenceByCategory: avgConfByCategory,
        timeline,
        topFeatures: features,
        config: {
          categories: config.classifier.categories,
          categoryLabels: config.classifier.categoryLabels,
          categoryColors: config.classifier.categoryColors,
          minConfidence: config.classifier.minConfidence,
        },
      },
    });
  } catch (err) {
    logger.error('Помилка генерації звіту', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/report/logs — логи
router.get('/logs', (req, res) => {
  try {
    const lines = parseInt(req.query.lines) || 100;
    const logs = logger.getLogs(lines);
    const errors = logger.getErrors(50);
    res.json({ success: true, data: { logs, errors } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/report/logs — очистити логи
router.delete('/logs', (req, res) => {
  try {
    logger.clearLogs();
    res.json({ success: true, message: 'Логи очищено' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── Утиліта: побудова часової шкали ─────────────────────────────────────────
function buildTimeline(history, days = 14) {
  const now = new Date();
  const result = [];

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().slice(0, 10);

    const dayEntries = history.filter(e => {
      if (!e.timestamp) return false;
      return e.timestamp.slice(0, 10) === dateStr;
    });

    const byCategory = {};
    config.classifier.categories.forEach(cat => { byCategory[cat] = 0; });
    dayEntries.forEach(e => {
      if (byCategory[e.category] !== undefined) byCategory[e.category]++;
    });

    result.push({
      date: dateStr,
      total: dayEntries.length,
      ...byCategory,
    });
  }
  return result;
}

module.exports = router;
