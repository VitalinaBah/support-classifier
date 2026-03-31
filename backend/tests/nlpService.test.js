/**
 * Unit-тести для nlpService.js
 * Запуск: node tests/nlpService.test.js
 *
 * Використовує вбудований модуль Node.js `assert` — без зовнішніх залежностей.
 */

const assert = require('assert');
const { MultinomialNaiveBayes, preprocess, trainTestSplit } = require('../src/services/nlpService');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    → ${err.message}`);
    failed++;
  }
}

// ─── preprocess ──────────────────────────────────────────────────────────────
console.log('\n[preprocess]');

test('повертає масив токенів з нормального тексту', () => {
  const tokens = preprocess('Не можу увійти в систему, виникла помилка');
  assert.ok(Array.isArray(tokens), 'результат — масив');
  assert.ok(tokens.length > 0, 'масив не порожній');
});

test('фільтрує токени коротші за 3 символи', () => {
  const tokens = preprocess('я ти він вона система');
  tokens.forEach(t => assert.ok(t.length > 2, `токен "${t}" занадто короткий`));
});

test('переводить текст у нижній регістр', () => {
  const tokens = preprocess('ПОМИЛКА СИСТЕМИ');
  tokens.forEach(t => assert.strictEqual(t, t.toLowerCase(), `токен "${t}" не в нижньому регістрі`));
});

test('видаляє стоп-слова', () => {
  const tokens = preprocess('та як але або тому що система');
  assert.ok(!tokens.includes('та'), 'стоп-слово "та" не повинне бути');
  assert.ok(!tokens.includes('або'), 'стоп-слово "або" не повинне бути');
  assert.ok(tokens.includes('система'), '"система" повинна залишитись');
});

test('повертає порожній масив для порожнього рядка', () => {
  const tokens = preprocess('');
  assert.deepStrictEqual(tokens, []);
});

test('повертає порожній масив для null/undefined', () => {
  assert.deepStrictEqual(preprocess(null), []);
  assert.deepStrictEqual(preprocess(undefined), []);
});

test('видаляє пунктуацію та цифри', () => {
  const tokens = preprocess('помилка 404! сервер#не відповідає...');
  tokens.forEach(t => {
    assert.ok(!/[0-9!#.,]/.test(t), `токен "${t}" містить заборонені символи`);
  });
});

test('зберігає літеру ґ (BUG-004 fix)', () => {
  const tokens = preprocess('ґудзик ґрунт');
  assert.ok(tokens.some(t => t.includes('ґ')), 'літера ґ повинна зберігатись після виправлення BUG-004');
});

// ─── trainTestSplit ───────────────────────────────────────────────────────────
console.log('\n[trainTestSplit]');

const SAMPLES = Array.from({ length: 10 }, (_, i) => ({ text: `текст ${i}`, category: 'technical' }));

test('повертає об\'єкт з полями train та test', () => {
  const result = trainTestSplit(SAMPLES, 0.2);
  assert.ok('train' in result, 'відсутнє поле train');
  assert.ok('test' in result, 'відсутнє поле test');
});

test('сума train + test дорівнює загальній кількості прикладів', () => {
  const { train, test } = trainTestSplit(SAMPLES, 0.2);
  assert.strictEqual(train.length + test.length, SAMPLES.length);
});

test('тестова вибірка ~20% від загального обсягу', () => {
  const { test } = trainTestSplit(SAMPLES, 0.2);
  assert.strictEqual(test.length, Math.max(1, Math.floor(SAMPLES.length * 0.2)));
});

test('результат детермінований (однаковий seed → однаковий порядок)', () => {
  const r1 = trainTestSplit(SAMPLES, 0.2, 42);
  const r2 = trainTestSplit(SAMPLES, 0.2, 42);
  assert.deepStrictEqual(r1.train.map(s => s.text), r2.train.map(s => s.text));
});

// ─── MultinomialNaiveBayes ────────────────────────────────────────────────────
console.log('\n[MultinomialNaiveBayes]');

const TRAIN_DATA = [
  { text: 'Не можу увійти в систему виникла помилка входу', category: 'technical' },
  { text: 'Додаток постійно вилітає при запуску на телефоні', category: 'technical' },
  { text: 'Сервер не відповідає помилка з\'єднання з базою даних', category: 'technical' },
  { text: 'Поверніть кошти за замовлення оплата пройшла двічі', category: 'financial' },
  { text: 'Двічі списали гроші з картки хочу повернення оплати', category: 'financial' },
  { text: 'Платіж завис у обробці гроші не повернуті рахунок', category: 'financial' },
  { text: 'Як змінити пароль у налаштуваннях особистого акаунту', category: 'informational' },
  { text: 'Які тарифні плани пропонуєте для корпоративних клієнтів', category: 'informational' },
  { text: 'Де знайти документацію щодо використання програми', category: 'informational' },
];

let clf;

test('успішно навчається на валідних даних', () => {
  clf = new MultinomialNaiveBayes();
  clf.train(TRAIN_DATA);
  assert.strictEqual(clf.trained, true);
});

test('кидає помилку при навчанні на менш ніж 3 прикладах', () => {
  const bad = new MultinomialNaiveBayes();
  assert.throws(() => bad.train([{ text: 'текст', category: 'technical' }]), /Недостатньо/);
});

test('predict повертає очікувані поля', () => {
  const result = clf.predict('помилка при вході в систему');
  assert.ok('category' in result, 'відсутнє поле category');
  assert.ok('confidence' in result, 'відсутнє поле confidence');
  assert.ok('probabilities' in result, 'відсутнє поле probabilities');
  assert.ok('tokens' in result, 'відсутнє поле tokens');
  assert.ok('tokenCount' in result, 'відсутнє поле tokenCount');
});

test('confidence в діапазоні [0, 1]', () => {
  const result = clf.predict('платіж не прийшов поверніть гроші');
  assert.ok(result.confidence >= 0 && result.confidence <= 1, `confidence = ${result.confidence} поза діапазоном`);
});

test('сума ймовірностей ≈ 1.0', () => {
  const result = clf.predict('де знайти документацію');
  const sum = Object.values(result.probabilities).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1.0) < 0.01, `сума ймовірностей = ${sum}, очікується 1.0`);
});

test('predict класифікує технічне звернення правильно', () => {
  const result = clf.predict('додаток вилітає помилка сервера');
  assert.strictEqual(result.category, 'technical', `очікувалось "technical", отримано "${result.category}"`);
});

test('predict класифікує фінансове звернення правильно', () => {
  const result = clf.predict('поверніть кошти двічі списали платіж');
  assert.strictEqual(result.category, 'financial', `очікувалось "financial", отримано "${result.category}"`);
});

test('predict кидає помилку для ненавченої моделі', () => {
  const untrained = new MultinomialNaiveBayes();
  assert.throws(() => untrained.predict('тест'), /не навчена/);
});

test('predict кидає помилку для тексту без значущих слів', () => {
  assert.throws(() => clf.predict('та або але'), /короткий|значущих/);
});

test('getTopFeatures повертає слова для кожної категорії', () => {
  const features = clf.getTopFeatures(3);
  const cats = Object.keys(features);
  assert.ok(cats.length === 3, `очікується 3 категорії, отримано ${cats.length}`);
  cats.forEach(cat => {
    assert.ok(Array.isArray(features[cat]), `features[${cat}] має бути масивом`);
    assert.ok(features[cat].length > 0, `features[${cat}] порожній`);
  });
});

test('serialize / deserialize відновлює стан моделі', () => {
  const data = clf.serialize();
  const clf2 = new MultinomialNaiveBayes();
  clf2.deserialize(data);
  assert.strictEqual(clf2.trained, true);
  const r1 = clf.predict('помилка входу сервер');
  const r2 = clf2.predict('помилка входу сервер');
  assert.strictEqual(r1.category, r2.category, 'категорії після десеріалізації мають збігатись');
});

// ─── Підсумок ──────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(45)}`);
console.log(`Результат: ${passed} пройдено, ${failed} провалено`);
if (failed > 0) {
  process.exit(1);
} else {
  console.log('Всі тести пройдено успішно.');
}
