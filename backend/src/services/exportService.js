/**
 * Export Service — модуль експорту даних у форматах JSON та CSV
 * Додано у версії 2.0.0 (Модульний контроль №2 — Частина 4)
 *
 * Підтримує:
 *  - експорт історії класифікацій
 *  - експорт навчальних даних
 *  - експорт звітів та метрик
 *  - експорт у форматах JSON, CSV
 *  - збереження у файл (./exports) або повернення вмісту
 */

const fs = require('fs');
const path = require('path');
const config = require('../../config.json');
const logger = require('./loggerService');

// ─── Шлях до директорії експорту ──────────────────────────────────────────────
const EXPORT_DIR = path.resolve(__dirname, '../../', config.paths.exports || './exports');

// Створюємо директорію якщо її немає
if (!fs.existsSync(EXPORT_DIR)) {
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
  logger.info(`Створено директорію експорту: ${EXPORT_DIR}`);
}

// ─── Допоміжна: екранування CSV-значення ─────────────────────────────────────
function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Якщо містить кому, лапки або новий рядок — обгортаємо в лапки і подвоюємо лапки
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ─── Конвертація масиву об'єктів у CSV ───────────────────────────────────────
function arrayToCSV(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return columns.join(config.export.csvDelimiter || ',') + '\n';
  }
  const delimiter = config.export.csvDelimiter || ',';
  const header = columns.join(delimiter);
  const data = rows.map(row =>
    columns.map(col => csvEscape(row[col])).join(delimiter)
  );
  return [header, ...data].join('\n') + '\n';
}

// ─── Згенерувати ім'я файлу з міткою часу ────────────────────────────────────
function buildFilename(prefix, format) {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  return `${prefix}_${ts}.${format}`;
}

// ─── Експорт історії ──────────────────────────────────────────────────────────
function exportHistory(history, format = 'json') {
  if (!['json', 'csv'].includes(format)) {
    throw new Error(`Непідтримуваний формат експорту: "${format}". Доступні: json, csv.`);
  }

  if (!Array.isArray(history)) {
    throw new Error('Історія повинна бути масивом.');
  }

  let content;
  let mimeType;
  const filename = buildFilename('history', format);

  if (format === 'json') {
    content = JSON.stringify({
      exportedAt: new Date().toISOString(),
      version: config.app.version,
      type: 'classification_history',
      total: history.length,
      records: history,
    }, null, 2);
    mimeType = 'application/json; charset=utf-8';
  } else {
    // CSV
    const columns = ['timestamp', 'text', 'category', 'categoryLabel', 'confidence'];
    const rows = history.map(h => ({
      timestamp: h.timestamp || '',
      text: h.text || '',
      category: h.category || '',
      categoryLabel: h.categoryLabel || h.category || '',
      confidence: h.confidence !== undefined
        ? Number(h.confidence).toFixed(4)
        : '',
    }));
    content = arrayToCSV(rows, columns);
    mimeType = 'text/csv; charset=utf-8';
  }

  // Зберігаємо у файл
  const filepath = path.join(EXPORT_DIR, filename);
  fs.writeFileSync(filepath, content, 'utf-8');
  logger.info(`Експортовано історію (${format})`, { filename, records: history.length });

  return { content, filename, mimeType, filepath };
}

// ─── Експорт навчальних даних ────────────────────────────────────────────────
function exportTrainingData(samples, format = 'json') {
  if (!['json', 'csv'].includes(format)) {
    throw new Error(`Непідтримуваний формат експорту: "${format}". Доступні: json, csv.`);
  }

  if (!Array.isArray(samples)) {
    throw new Error('Навчальні дані повинні бути масивом.');
  }

  let content;
  let mimeType;
  const filename = buildFilename('training_data', format);

  if (format === 'json') {
    content = JSON.stringify({
      exportedAt: new Date().toISOString(),
      version: config.app.version,
      type: 'training_data',
      total: samples.length,
      categories: config.classifier.categories,
      samples,
    }, null, 2);
    mimeType = 'application/json; charset=utf-8';
  } else {
    const columns = ['text', 'category'];
    content = arrayToCSV(samples, columns);
    mimeType = 'text/csv; charset=utf-8';
  }

  const filepath = path.join(EXPORT_DIR, filename);
  fs.writeFileSync(filepath, content, 'utf-8');
  logger.info(`Експортовано навчальні дані (${format})`, { filename, samples: samples.length });

  return { content, filename, mimeType, filepath };
}

// ─── Експорт звіту з метриками ───────────────────────────────────────────────
function exportReport(reportData, format = 'json') {
  if (!['json', 'csv'].includes(format)) {
    throw new Error(`Непідтримуваний формат експорту: "${format}". Доступні: json, csv.`);
  }

  let content;
  let mimeType;
  const filename = buildFilename('report', format);

  if (format === 'json') {
    content = JSON.stringify({
      exportedAt: new Date().toISOString(),
      version: config.app.version,
      type: 'analytical_report',
      report: reportData,
    }, null, 2);
    mimeType = 'application/json; charset=utf-8';
  } else {
    // Для CSV — формуємо плоску таблицю розподілу по категоріям
    const dist = reportData.categoryDistribution || {};
    const labels = config.classifier.categoryLabels;
    const rows = Object.entries(dist).map(([cat, count]) => ({
      category: cat,
      label: labels[cat] || cat,
      count,
      avgConfidence: (reportData.avgConfidenceByCategory || {})[cat] || 0,
    }));
    content = arrayToCSV(rows, ['category', 'label', 'count', 'avgConfidence']);
    mimeType = 'text/csv; charset=utf-8';
  }

  const filepath = path.join(EXPORT_DIR, filename);
  fs.writeFileSync(filepath, content, 'utf-8');
  logger.info(`Експортовано звіт (${format})`, { filename });

  return { content, filename, mimeType, filepath };
}

// ─── Парсинг CSV-файлу для batch-класифікації ────────────────────────────────
function parseCSVTexts(csvContent) {
  if (typeof csvContent !== 'string' || csvContent.trim().length === 0) {
    throw new Error('CSV файл порожній або має невірний формат.');
  }

  const lines = csvContent.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length === 0) {
    throw new Error('CSV файл не містить рядків для обробки.');
  }

  const texts = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.length === 0) continue;
    // Простий парсер: беремо першу колонку (текст), можливо в лапках
    let text = line;
    // Якщо рядок починається з лапок — видобуваємо вміст до закриваючої лапки
    if (text.startsWith('"')) {
      const closeIdx = text.indexOf('"', 1);
      if (closeIdx > 0) text = text.slice(1, closeIdx).replace(/""/g, '"');
    } else if (text.includes(',')) {
      // Беремо першу колонку
      text = text.split(',')[0];
    }
    text = text.trim();
    if (text.length > 0 && text.toLowerCase() !== 'text') {
      texts.push(text);
    }
  }

  if (texts.length === 0) {
    throw new Error('Не знайдено жодного валідного тексту в CSV файлі.');
  }

  return texts;
}

// ─── Парсинг JSON-файлу для batch-класифікації ───────────────────────────────
function parseJSONTexts(jsonContent) {
  let parsed;
  try {
    parsed = typeof jsonContent === 'string' ? JSON.parse(jsonContent) : jsonContent;
  } catch (err) {
    throw new Error(`Невалідний JSON: ${err.message}`);
  }

  let texts = [];
  if (Array.isArray(parsed)) {
    // Масив рядків або об'єктів {text: ...}
    texts = parsed.map(item => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && typeof item.text === 'string') return item.text;
      return null;
    }).filter(Boolean);
  } else if (parsed && Array.isArray(parsed.texts)) {
    texts = parsed.texts.filter(t => typeof t === 'string');
  } else if (parsed && Array.isArray(parsed.records)) {
    texts = parsed.records.map(r => r.text).filter(t => typeof t === 'string');
  } else {
    throw new Error('JSON має містити масив рядків або об\'єктів з полем "text".');
  }

  if (texts.length === 0) {
    throw new Error('Не знайдено жодного тексту у JSON файлі.');
  }
  return texts;
}

// ─── Універсальний парсер залежно від формату ────────────────────────────────
function parseTextsFromFile(content, format) {
  const fmt = (format || '').toLowerCase();
  if (fmt === 'json') return parseJSONTexts(content);
  if (fmt === 'csv') return parseCSVTexts(content);
  if (fmt === 'txt') {
    const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) throw new Error('TXT файл порожній.');
    return lines;
  }
  throw new Error(`Непідтримуваний формат файлу: "${format}". Доступні: json, csv, txt.`);
}

// ─── Список файлів у директорії експорту ─────────────────────────────────────
function listExports() {
  if (!fs.existsSync(EXPORT_DIR)) return [];
  return fs.readdirSync(EXPORT_DIR)
    .filter(f => f.endsWith('.json') || f.endsWith('.csv'))
    .map(f => {
      const stat = fs.statSync(path.join(EXPORT_DIR, f));
      return {
        filename: f,
        size: stat.size,
        createdAt: stat.birthtime.toISOString(),
        modifiedAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

module.exports = {
  exportHistory,
  exportTrainingData,
  exportReport,
  parseTextsFromFile,
  parseCSVTexts,
  parseJSONTexts,
  listExports,
  EXPORT_DIR,
};
