const fs = require('fs');
const path = require('path');
const config = require('../../config.json');
const { MultinomialNaiveBayes, trainTestSplit } = require('./nlpService');
const logger = require('./loggerService');

const MODEL_PATH = path.resolve(__dirname, '../../', config.paths.modelFile);
const HISTORY_PATH = path.resolve(__dirname, '../../', config.paths.historyFile);
const MODEL_DIR = path.dirname(MODEL_PATH);

if (!fs.existsSync(MODEL_DIR)) {
  fs.mkdirSync(MODEL_DIR, { recursive: true });
}

// Singleton classifier instance
let classifierInstance = new MultinomialNaiveBayes();
let modelMetadata = null;

// ─── Збереження моделі ────────────────────────────────────────────────────────
function saveModel(metadata = {}) {
  try {
    const data = {
      ...classifierInstance.serialize(),
      metadata: {
        trainedAt: new Date().toISOString(),
        version: config.app.version,
        ...metadata,
      },
    };
    fs.writeFileSync(MODEL_PATH, JSON.stringify(data, null, 2), 'utf8');
    modelMetadata = data.metadata;
    logger.info('Модель збережена', { path: MODEL_PATH });
    return true;
  } catch (err) {
    logger.error('Помилка збереження моделі', { error: err.message });
    return false;
  }
}

// ─── Завантаження моделі ──────────────────────────────────────────────────────
function loadModel() {
  try {
    if (!fs.existsSync(MODEL_PATH)) {
      logger.info('Файл моделі не знайдено, потрібне навчання');
      return false;
    }
    const data = JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
    classifierInstance.deserialize(data);
    modelMetadata = data.metadata || {};
    logger.info('Модель завантажена', { trainedAt: modelMetadata.trainedAt });
    return true;
  } catch (err) {
    logger.error('Помилка завантаження моделі', { error: err.message });
    return false;
  }
}

// ─── Навчання моделі ──────────────────────────────────────────────────────────
function trainModel(samples) {
  if (!Array.isArray(samples) || samples.length === 0) {
    throw new Error('Масив навчальних прикладів порожній');
  }

  const validSamples = samples.filter(s => s.text && s.category && s.text.trim().length > 5);
  if (validSamples.length < 6) {
    throw new Error(`Замало валідних прикладів: ${validSamples.length} (мінімум 6)`);
  }

  logger.info('Починаємо навчання моделі', { total: validSamples.length });

  const { train, test } = trainTestSplit(validSamples, config.classifier.testSplitRatio);
  logger.info('Поділ даних', { train: train.length, test: test.length });

  const classifier = new MultinomialNaiveBayes();
  classifier.train(train);

  // Оцінка на тестовій вибірці
  const evaluation = classifier.evaluate(test);
  const topFeatures = classifier.getTopFeatures(15);

  logger.info('Навчання завершено', {
    accuracy: evaluation.accuracy,
    trainSize: train.length,
    testSize: test.length,
  });

  // Замінюємо глобальний екземпляр
  classifierInstance = classifier;

  const metadata = {
    trainSize: train.length,
    testSize: test.length,
    accuracy: evaluation.accuracy,
    categories: Object.keys(evaluation.metrics),
    macroF1: evaluation.macroAvg.f1,
  };

  saveModel(metadata);

  return { evaluation, topFeatures, trainSize: train.length, testSize: test.length };
}

// ─── Класифікація ─────────────────────────────────────────────────────────────
function classify(text) {
  if (!classifierInstance.trained) {
    // Спроба завантажити модель
    if (!loadModel()) {
      throw new Error('Модель не навчена. Перейдіть до розділу "Навчання" та навчіть модель.');
    }
  }
  const result = classifierInstance.predict(text);
  saveToHistory({ text, ...result });
  return result;
}

// ─── Статус моделі ────────────────────────────────────────────────────────────
function getModelStatus() {
  return {
    trained: classifierInstance.trained,
    metadata: modelMetadata,
    modelFileExists: fs.existsSync(MODEL_PATH),
    vocabularySize: classifierInstance.vocabulary?.length || 0,
    categories: classifierInstance.model ? Object.keys(classifierInstance.model) : [],
  };
}

// ─── Отримати важливі ознаки ──────────────────────────────────────────────────
function getTopFeatures(n = 15) {
  if (!classifierInstance.trained) return {};
  return classifierInstance.getTopFeatures(n);
}

// ─── Збереження/завантаження історії ─────────────────────────────────────────
function saveToHistory(entry) {
  try {
    let history = loadHistory();
    history.push({
      id: Date.now(),
      timestamp: new Date().toISOString(),
      text: entry.text.slice(0, 300),
      category: entry.category,
      confidence: entry.confidence,
      probabilities: entry.probabilities,
    });
    // Зберігаємо тільки останні 500 записів
    if (history.length > 500) history = history.slice(-500);
    fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2), 'utf8');
  } catch (err) {
    logger.error('Помилка збереження в історію', { error: err.message });
  }
}

function loadHistory() {
  try {
    if (!fs.existsSync(HISTORY_PATH)) return [];
    return JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
  } catch {
    return [];
  }
}

function clearHistory() {
  try {
    fs.writeFileSync(HISTORY_PATH, '[]', 'utf8');
    logger.info('Історію класифікацій очищено');
    return true;
  } catch (err) {
    logger.error('Помилка очищення історії', { error: err.message });
    return false;
  }
}

// ─── Статистика ───────────────────────────────────────────────────────────────
function getStats() {
  const history = loadHistory();
  const stats = {
    total: history.length,
    byCategory: {},
    avgConfidence: 0,
    recentActivity: [],
  };

  const categories = config.classifier.categories;
  categories.forEach(cat => { stats.byCategory[cat] = 0; });

  let totalConf = 0;
  history.forEach(entry => {
    if (stats.byCategory[entry.category] !== undefined) {
      stats.byCategory[entry.category]++;
    }
    totalConf += entry.confidence || 0;
  });

  stats.avgConfidence = history.length > 0
    ? parseFloat((totalConf / history.length).toFixed(4))
    : 0;

  stats.recentActivity = history.slice(-10).reverse();

  return stats;
}

// Ініціалізація: спробувати завантажити модель при старті
loadModel();

module.exports = {
  trainModel,
  classify,
  getModelStatus,
  getTopFeatures,
  loadHistory,
  clearHistory,
  getStats,
  loadModel,
};
