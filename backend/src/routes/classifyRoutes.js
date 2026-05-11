/**
 * Classification Routes — REST API маршрути класифікації
 * v2.0.0 — покращена валідація, додано endpoint /batch-file для класифікації з файлу
 */

const express = require('express');
const router = express.Router();
const { classify, loadHistory, clearHistory, getStats } = require('../services/modelService');
const exportService = require('../services/exportService');
const logger = require('../services/loggerService');
const config = require('../../config.json');

const VALID = config.validation || {};
const MIN_LEN = VALID.minTextLength || 5;
const MAX_LEN = VALID.maxTextLength || 2000;
const MAX_BATCH = VALID.maxBatchSize || 50;

// ─── Допоміжна: валідація одного тексту ──────────────────────────────────────
function validateText(text) {
  if (text === null || text === undefined) {
    return 'Поле "text" відсутнє. Введіть текст звернення.';
  }
  if (typeof text !== 'string') {
    return 'Поле "text" має бути рядком (строкою).';
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 'Текст не може бути порожнім або складатися лише з пробілів.';
  }
  if (trimmed.length < MIN_LEN) {
    return `Текст занадто короткий — введіть мінімум ${MIN_LEN} символів (зараз: ${trimmed.length}).`;
  }
  if (trimmed.length > MAX_LEN) {
    return `Текст занадто довгий — максимум ${MAX_LEN} символів (зараз: ${trimmed.length}).`;
  }
  // Перевірка: чи не складається текст лише з цифр та символів (без літер)
  if (!/[a-zA-Zа-яА-ЯіІїЇєЄ]/.test(trimmed)) {
    return 'Текст повинен містити хоча б одну літеру (не лише цифри або символи).';
  }
  return null; // OK
}

// ─── POST /api/classify ──────────────────────────────────────────────────────
router.post('/', (req, res) => {
  try {
    const { text } = req.body;

    const validationError = validateText(text);
    if (validationError) {
      logger.info('Невалідний ввід для класифікації', { error: validationError });
      return res.status(400).json({ success: false, error: validationError });
    }

    const trimmed = text.trim();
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
      error: isModelError
        ? 'Модель ще не навчена. Перейдіть на сторінку "Навчання" і натисніть "Навчити модель".'
        : err.message,
    });
  }
});

// ─── POST /api/classify/batch ────────────────────────────────────────────────
router.post('/batch', (req, res) => {
  try {
    const { texts } = req.body;

    if (!Array.isArray(texts)) {
      return res.status(400).json({
        success: false,
        error: 'Поле "texts" повинно бути масивом текстів.',
      });
    }
    if (texts.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Масив текстів порожній — додайте хоча б один елемент.',
      });
    }
    if (texts.length > MAX_BATCH) {
      return res.status(400).json({
        success: false,
        error: `Перевищено ліміт: максимум ${MAX_BATCH} текстів за один запит (надіслано: ${texts.length}).`,
      });
    }

    const results = texts.map((text, idx) => {
      const validationError = validateText(text);
      if (validationError) {
        return { index: idx, text, success: false, error: validationError };
      }
      try {
        const result = classify(text.trim());
        return { index: idx, text, ...result, success: true };
      } catch (e) {
        return { index: idx, text, success: false, error: e.message };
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

// ─── POST /api/classify/batch-file ──────────────────────────────────────────
// v2.0: пакетна класифікація з вмісту файлу (JSON/CSV/TXT) у тілі запиту
router.post('/batch-file', (req, res) => {
  try {
    const { content, format, filename } = req.body;

    if (!content || typeof content !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Поле "content" відсутнє або має невірний формат. Надішліть текстовий вміст файлу.',
      });
    }
    if (!format) {
      return res.status(400).json({
        success: false,
        error: 'Поле "format" відсутнє. Вкажіть формат: "json", "csv" або "txt".',
      });
    }
    const maxSize = VALID.maxFileUploadSize || 1048576;
    if (content.length > maxSize) {
      return res.status(400).json({
        success: false,
        error: `Файл занадто великий — максимум ${Math.round(maxSize / 1024)} КБ.`,
      });
    }

    let texts;
    try {
      texts = exportService.parseTextsFromFile(content, format);
    } catch (parseErr) {
      return res.status(400).json({
        success: false,
        error: `Помилка парсингу файлу: ${parseErr.message}`,
      });
    }

    if (texts.length > MAX_BATCH) {
      return res.status(400).json({
        success: false,
        error: `Файл містить ${texts.length} текстів, максимум за один запит: ${MAX_BATCH}.`,
      });
    }

    const results = texts.map((text, idx) => {
      const validationError = validateText(text);
      if (validationError) {
        return { index: idx, text, success: false, error: validationError };
      }
      try {
        const result = classify(text.trim());
        return { index: idx, text, ...result, success: true };
      } catch (e) {
        return { index: idx, text, success: false, error: e.message };
      }
    });

    const successful = results.filter(r => r.success);
    logger.info('Пакетна класифікація з файлу', {
      filename: filename || 'unknown',
      format,
      total: texts.length,
      successful: successful.length,
    });

    res.json({
      success: true,
      data: {
        filename: filename || null,
        format,
        results,
        total: texts.length,
        successful: successful.length,
        failed: texts.length - successful.length,
      },
    });
  } catch (err) {
    logger.error('Помилка batch-file', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/classify/history ───────────────────────────────────────────────
router.get('/history', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    if (isNaN(limit) || limit < 1 || limit > 10000) {
      return res.status(400).json({
        success: false,
        error: 'Параметр "limit" має бути числом від 1 до 10000.',
      });
    }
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

// ─── DELETE /api/classify/history ────────────────────────────────────────────
router.delete('/history', (req, res) => {
  try {
    clearHistory();
    res.json({ success: true, message: 'Історію очищено' });
  } catch (err) {
    logger.error('Помилка очищення історії', { error: err.message });
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/classify/stats ─────────────────────────────────────────────────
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
