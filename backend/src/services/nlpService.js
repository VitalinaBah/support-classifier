/**
 * NLP Service — TF-IDF vectorization + Multinomial Naive Bayes classifier
 * Реалізовано вручну без зовнішніх ML бібліотек
 */

// ─── Стоп-слова ──────────────────────────────────────────────────────────────
const STOP_WORDS = new Set([
  // Українські
  'та', 'що', 'як', 'для', 'але', 'або', 'тому', 'який', 'яка', 'яке',
  'які', 'через', 'після', 'перед', 'при', 'про', 'під', 'над', 'між', 'без',
  'вже', 'ще', 'тут', 'там', 'коли', 'якщо', 'щоб', 'бо', 'всі', 'всіх',
  'він', 'вона', 'воно', 'вони', 'ми', 'ви', 'мені', 'тобі', 'нам', 'вам',
  'мій', 'твій', 'його', 'наш', 'ваш', 'їх', 'свій', 'своя', 'своє',
  'цей', 'ця', 'це', 'ці', 'той', 'те', 'ті',
  'більше', 'менше', 'багато', 'мало', 'один', 'два', 'три',
  'де', 'куди', 'звідки',
  'буде', 'була', 'було', 'були', 'бути', 'може', 'мати', 'мав', 'мала',
  'хочу', 'хоче', 'можу', 'можна', 'треба', 'потрібно', 'слід',
  'будь', 'ласка', 'дякую', 'вітаю', 'добрий', 'день',
  // Прийменники та сполучники
  'до', 'від', 'на', 'по', 'за', 'зі', 'із', 'уже', 'вже',
  // Англійські
  'the', 'and', 'but', 'with', 'from', 'was', 'were', 'been',
  'have', 'has', 'had', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'shall', 'can', 'this', 'that', 'these', 'those',
  'what', 'when', 'where', 'who', 'how', 'why', 'which', 'not', 'for',
  'are', 'you', 'your', 'they', 'their', 'our', 'his', 'her', 'its',
]);

// ─── Попередня обробка тексту ─────────────────────────────────────────────────
function preprocess(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token.length > 2 && !STOP_WORDS.has(token));
}

// ─── TF (Term Frequency) ──────────────────────────────────────────────────────
function computeTF(tokens) {
  const tf = {};
  tokens.forEach(t => { tf[t] = (tf[t] || 0) + 1; });
  const total = tokens.length || 1;
  Object.keys(tf).forEach(k => { tf[k] /= total; });
  return tf;
}

// ─── IDF (Inverse Document Frequency) ────────────────────────────────────────
function computeIDF(tokenizedCorpus) {
  const N = tokenizedCorpus.length;
  const df = {};
  tokenizedCorpus.forEach(tokens => {
    new Set(tokens).forEach(t => { df[t] = (df[t] || 0) + 1; });
  });
  const idf = {};
  Object.keys(df).forEach(t => {
    // Формула з згладжуванням: log((N+1)/(df+1)) + 1
    idf[t] = Math.log((N + 1) / (df[t] + 1)) + 1;
  });
  return idf;
}

// ─── TF-IDF вектор ────────────────────────────────────────────────────────────
function tfidfVector(tokens, idf) {
  const tf = computeTF(tokens);
  const vector = {};
  Object.keys(tf).forEach(t => {
    if (idf[t] !== undefined) {
      vector[t] = tf[t] * idf[t];
    }
  });
  return vector;
}

// ─── Мultinomial Naive Bayes класифікатор ─────────────────────────────────────
class MultinomialNaiveBayes {
  constructor() {
    this.model = null;
    this.idf = null;
    this.vocabulary = [];
    this.trained = false;
  }

  /**
   * Навчання моделі
   * @param {Array} samples - [{text, category}]
   */
  train(samples) {
    if (!samples || samples.length < 3) {
      throw new Error('Недостатньо навчальних прикладів (мінімум 3)');
    }

    const tokenized = samples.map(s => ({
      tokens: preprocess(s.text),
      category: s.category,
    }));

    // Обчислюємо IDF по всьому корпусу
    this.idf = computeIDF(tokenized.map(t => t.tokens));
    this.vocabulary = Object.keys(this.idf);

    // Групуємо по категоріям
    const categories = {};
    tokenized.forEach(({ tokens, category }) => {
      if (!categories[category]) {
        categories[category] = { docCount: 0, wordCounts: {}, totalWords: 0 };
      }
      categories[category].docCount++;
      const tfidf = tfidfVector(tokens, this.idf);
      Object.entries(tfidf).forEach(([term, weight]) => {
        categories[category].wordCounts[term] =
          (categories[category].wordCounts[term] || 0) + weight;
        categories[category].totalWords += weight;
      });
    });

    const totalDocs = samples.length;
    const vocabSize = this.vocabulary.length;

    this.model = {};
    Object.entries(categories).forEach(([cat, data]) => {
      // Log prior probability P(class)
      this.model[cat] = {
        logPrior: Math.log(data.docCount / totalDocs),
        wordCounts: data.wordCounts,
        totalWords: data.totalWords,
        vocabSize,
        docCount: data.docCount,
      };
    });

    this.trained = true;
  }

  /**
   * Класифікація тексту
   * @param {string} text
   * @returns {{ category, confidence, probabilities, tokens }}
   */
  predict(text) {
    if (!this.trained || !this.model) {
      throw new Error('Модель не навчена. Спочатку виконайте навчання.');
    }

    const tokens = preprocess(text);
    if (tokens.length === 0) {
      throw new Error('Текст занадто короткий або не містить значущих слів.');
    }

    const vector = tfidfVector(tokens, this.idf);
    const logScores = {};

    Object.entries(this.model).forEach(([cat, data]) => {
      let score = data.logPrior;
      Object.entries(vector).forEach(([term, weight]) => {
        // Laplace smoothing: P(term|class) = (count + 1) / (total + vocab)
        const termCount = data.wordCounts[term] || 0;
        const logProb = Math.log(
          (termCount + 1) / (data.totalWords + data.vocabSize)
        );
        score += weight * logProb;
      });
      logScores[cat] = score;
    });

    // Softmax для перетворення в ймовірності
    const maxScore = Math.max(...Object.values(logScores));
    const expScores = {};
    let sumExp = 0;
    Object.entries(logScores).forEach(([cat, score]) => {
      expScores[cat] = Math.exp(score - maxScore);
      sumExp += expScores[cat];
    });

    const probabilities = {};
    Object.entries(expScores).forEach(([cat, exp]) => {
      probabilities[cat] = parseFloat((exp / sumExp).toFixed(4));
    });

    const predicted = Object.entries(probabilities).sort(([, a], [, b]) => b - a)[0];

    return {
      category: predicted[0],
      confidence: predicted[1],
      probabilities,
      tokens,
      tokenCount: tokens.length,
    };
  }

  /**
   * Оцінка точності на тестовій вибірці
   * @param {Array} testSamples - [{text, category}]
   */
  evaluate(testSamples) {
    const categories = Object.keys(this.model);
    const results = { correct: 0, total: testSamples.length, byCategory: {} };

    categories.forEach(cat => {
      results.byCategory[cat] = { tp: 0, fp: 0, fn: 0, tn: 0 };
    });

    const confusionMatrix = {};
    categories.forEach(actual => {
      confusionMatrix[actual] = {};
      categories.forEach(predicted => {
        confusionMatrix[actual][predicted] = 0;
      });
    });

    testSamples.forEach(sample => {
      try {
        const result = this.predict(sample.text);
        const predicted = result.category;
        const actual = sample.category;

        confusionMatrix[actual][predicted]++;
        if (predicted === actual) results.correct++;

        categories.forEach(cat => {
          if (predicted === cat && actual === cat) results.byCategory[cat].tp++;
          else if (predicted === cat && actual !== cat) results.byCategory[cat].fp++;
          else if (predicted !== cat && actual === cat) results.byCategory[cat].fn++;
          else results.byCategory[cat].tn++;
        });
      } catch {
        // Skip samples that fail to classify
      }
    });

    const accuracy = results.total > 0 ? results.correct / results.total : 0;

    const metrics = {};
    categories.forEach(cat => {
      const { tp, fp, fn } = results.byCategory[cat];
      const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
      const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
      const f1 = precision + recall > 0
        ? 2 * (precision * recall) / (precision + recall)
        : 0;
      metrics[cat] = {
        precision: parseFloat(precision.toFixed(4)),
        recall: parseFloat(recall.toFixed(4)),
        f1: parseFloat(f1.toFixed(4)),
      };
    });

    // Macro-average
    const macroAvg = {
      precision: parseFloat(
        (Object.values(metrics).reduce((s, m) => s + m.precision, 0) / categories.length).toFixed(4)
      ),
      recall: parseFloat(
        (Object.values(metrics).reduce((s, m) => s + m.recall, 0) / categories.length).toFixed(4)
      ),
      f1: parseFloat(
        (Object.values(metrics).reduce((s, m) => s + m.f1, 0) / categories.length).toFixed(4)
      ),
    };

    return {
      accuracy: parseFloat(accuracy.toFixed(4)),
      correct: results.correct,
      total: results.total,
      metrics,
      macroAvg,
      confusionMatrix,
    };
  }

  /**
   * Серіалізація моделі для збереження
   */
  serialize() {
    return {
      model: this.model,
      idf: this.idf,
      vocabulary: this.vocabulary,
      trained: this.trained,
      trainedAt: new Date().toISOString(),
    };
  }

  /**
   * Відновлення моделі з серіалізованих даних
   */
  deserialize(data) {
    this.model = data.model;
    this.idf = data.idf;
    this.vocabulary = data.vocabulary;
    this.trained = data.trained;
  }

  /**
   * Отримання найважливіших слів для кожної категорії
   */
  getTopFeatures(n = 10) {
    if (!this.trained) return {};
    const features = {};
    Object.entries(this.model).forEach(([cat, data]) => {
      features[cat] = Object.entries(data.wordCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, n)
        .map(([word, weight]) => ({ word, weight: parseFloat(weight.toFixed(4)) }));
    });
    return features;
  }
}

// ─── Поділ на навчальну та тестову вибірки ────────────────────────────────────
function trainTestSplit(samples, testRatio = 0.2, seed = 42) {
  // Детермінований shuffle (seeded)
  const shuffled = [...samples];
  let s = seed;
  for (let i = shuffled.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    const j = Math.abs(s) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const testSize = Math.max(1, Math.floor(shuffled.length * testRatio));
  return {
    train: shuffled.slice(testSize),
    test: shuffled.slice(0, testSize),
  };
}

module.exports = {
  MultinomialNaiveBayes,
  preprocess,
  trainTestSplit,
};
