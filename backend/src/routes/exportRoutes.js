/**
 * Export Routes — REST API маршрути для експорту даних
 * Додано у версії 2.0.0 (Модульний контроль №2 — Частина 4)
 *
 * Ендпоінти:
 *   GET /api/export/history?format=json|csv     — експорт історії
 *   GET /api/export/training?format=json|csv    — експорт навчальних даних
 *   GET /api/export/report?format=json|csv      — експорт звіту з метриками
 *   GET /api/export/list                        — список наявних файлів
 */

const express = require('express');
const router = express.Router();
const { loadHistory, getStats } = require('../services/modelService');
const exportService = require('../services/exportService');
const logger = require('../services/loggerService');
const config = require('../../config.json');
const fs = require('fs');
const path = require('path');

// ─── Валідація параметру format ───────────────────────────────────────────────
function validateFormat(req, res) {
  const format = (req.query.format || 'json').toLowerCase();
  const allowed = config.export.formats || ['json', 'csv'];
  if (!allowed.includes(format)) {
    res.status(400).json({
      success: false,
      error: `Невірний формат "${format}". Доступні: ${allowed.join(', ')}.`,
    });
    return null;
  }
  return format;
}

// ─── GET /api/export/history ─────────────────────────────────────────────────
router.get('/history', (req, res) => {
  try {
    const format = validateFormat(req, res);
    if (!format) return;

    const history = loadHistory();
    if (history.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Історія класифікацій порожня — немає що експортувати.',
      });
    }

    // Додаємо людино-зрозумілі назви категорій
    const labels = config.classifier.categoryLabels;
    const enriched = history.map(h => ({
      ...h,
      categoryLabel: labels[h.category] || h.category,
    }));

    const result = exportService.exportHistory(enriched, format);
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.content);
  } catch (err) {
    logger.error('Помилка експорту історії', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/export/training ────────────────────────────────────────────────
router.get('/training', (req, res) => {
  try {
    const format = validateFormat(req, res);
    if (!format) return;

    const trainingPath = path.resolve(__dirname, '../../', config.paths.trainingData);
    if (!fs.existsSync(trainingPath)) {
      return res.status(404).json({
        success: false,
        error: 'Файл навчальних даних не знайдено.',
      });
    }

    const raw = JSON.parse(fs.readFileSync(trainingPath, 'utf-8'));
    const samples = Array.isArray(raw) ? raw : (raw.samples || []);

    const result = exportService.exportTrainingData(samples, format);
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.content);
  } catch (err) {
    logger.error('Помилка експорту навчальних даних', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/export/report ──────────────────────────────────────────────────
router.get('/report', (req, res) => {
  try {
    const format = validateFormat(req, res);
    if (!format) return;

    const history = loadHistory();
    const stats = getStats();

    const categoryDist = {};
    const labels = config.classifier.categoryLabels;
    config.classifier.categories.forEach(cat => { categoryDist[cat] = 0; });
    history.forEach(e => {
      if (categoryDist[e.category] !== undefined) categoryDist[e.category]++;
    });

    const confSum = {};
    const confCount = {};
    config.classifier.categories.forEach(cat => { confSum[cat] = 0; confCount[cat] = 0; });
    history.forEach(e => {
      if (confSum[e.category] !== undefined) {
        confSum[e.category] += e.confidence || 0;
        confCount[e.category]++;
      }
    });
    const avgConf = {};
    config.classifier.categories.forEach(cat => {
      avgConf[cat] = confCount[cat] > 0
        ? parseFloat((confSum[cat] / confCount[cat]).toFixed(4))
        : 0;
    });

    const reportData = {
      version: config.app.version,
      generatedAt: new Date().toISOString(),
      totalClassifications: history.length,
      stats,
      categoryDistribution: categoryDist,
      categoryLabels: labels,
      avgConfidenceByCategory: avgConf,
    };

    const result = exportService.exportReport(reportData, format);
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.content);
  } catch (err) {
    logger.error('Помилка експорту звіту', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/export/list ────────────────────────────────────────────────────
router.get('/list', (req, res) => {
  try {
    const files = exportService.listExports();
    res.json({
      success: true,
      data: {
        total: files.length,
        directory: exportService.EXPORT_DIR,
        files,
      },
    });
  } catch (err) {
    logger.error('Помилка отримання списку експортів', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
