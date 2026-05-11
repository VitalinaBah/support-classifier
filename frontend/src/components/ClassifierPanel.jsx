import { useState } from 'react';
import { classifyText, classifyBatchFile } from '../api/api';

const CATEGORY_CONFIG = {
  technical: { label: 'Технічне', color: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE' },
  financial: { label: 'Фінансове', color: '#10B981', bg: '#ECFDF5', border: '#A7F3D0' },
  informational: { label: 'Інформаційне', color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
};

const EXAMPLES = [
  { text: 'Не можу увійти в систему, з\'являється помилка 404', category: 'technical' },
  { text: 'Хочу повернути кошти за покупку, товар не відповідає опису', category: 'financial' },
  { text: 'Як змінити пароль у налаштуваннях безпеки мого акаунту?', category: 'informational' },
  { text: 'Додаток вилітає при відкритті налаштувань на телефоні', category: 'technical' },
  { text: 'Мій платіж завис у обробці вже три дні', category: 'financial' },
  { text: 'Які тарифні плани ви пропонуєте для команд?', category: 'informational' },
];

export default function ClassifierPanel({ modelTrained }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const maxLength = 2000;

  const handleClassify = async () => {
    if (!text.trim()) {
      setError('Введіть текст звернення для класифікації.');
      return;
    }
    if (text.trim().length < 5) {
      setError('Текст занадто короткий (мінімум 5 символів).');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await classifyText(text);
      setResult(res.data);
      setHistory(prev => [{ text, result: res.data, time: new Date() }, ...prev.slice(0, 9)]);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      handleClassify();
    }
  };

  const handleExample = (example) => {
    setText(example.text);
    setResult(null);
    setError(null);
  };

  const handleClear = () => {
    setText('');
    setResult(null);
    setError(null);
  };

  // ─── v2.0: Пакетна класифікація з файлу ─────────────────────────────────────
  const [batchResults, setBatchResults] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // дозволяє повторно вибрати той самий файл
    if (!file) return;

    // Визначаємо формат за розширенням
    const name = file.name.toLowerCase();
    let format;
    if (name.endsWith('.json')) format = 'json';
    else if (name.endsWith('.csv')) format = 'csv';
    else if (name.endsWith('.txt')) format = 'txt';
    else {
      setError('Підтримуються лише файли: .json, .csv, .txt');
      return;
    }

    if (file.size > 1024 * 1024) {
      setError('Файл занадто великий — максимум 1 МБ.');
      return;
    }

    setError(null);
    setBatchLoading(true);
    setBatchResults(null);
    try {
      const content = await file.text();
      const res = await classifyBatchFile(content, format, file.name);
      setBatchResults(res.data);
      setHistory(prev => [
        ...res.data.results.filter(r => r.success).map(r => ({
          text: r.text,
          result: r,
          time: new Date(),
          fromFile: file.name,
        })),
        ...prev,
      ].slice(0, 50));
    } catch (e) {
      setError(e.message);
    } finally {
      setBatchLoading(false);
    }
  };

  return (
    <div>
      <div className="section-title">Класифікація звернень</div>
      <div className="section-subtitle">
        Введіть текст звернення — система визначить його тип: технічне, фінансове або інформаційне.
      </div>

      {!modelTrained && (
        <div className="alert alert-warning mb-4">
          <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          Модель не навчена. Перейдіть до розділу «Навчання», щоб навчити класифікатор.
        </div>
      )}

      <div className="grid-2">
        {/* Input Panel */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              Введення тексту
            </span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Текст звернення</label>
              <textarea
                className={`textarea ${error ? 'error' : ''}`}
                style={{ minHeight: 140 }}
                placeholder="Введіть текст звернення до служби підтримки...&#10;&#10;Наприклад: «Не можу увійти в систему, з'являється помилка 500»"
                value={text}
                onChange={(e) => {
                  setText(e.target.value.slice(0, maxLength));
                  setError(null);
                }}
                onKeyDown={handleKeyDown}
                disabled={loading}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="form-hint">Ctrl+Enter для класифікації</span>
                <span className={`char-count ${text.length > maxLength * 0.9 ? 'warn' : ''}`}>
                  {text.length}/{maxLength}
                </span>
              </div>
            </div>

            {error && (
              <div className="alert alert-error">
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
                </svg>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className={`btn btn-primary ${loading ? 'btn-loading' : ''}`}
                style={{ flex: 1 }}
                onClick={handleClassify}
                disabled={loading || !text.trim()}
              >
                {loading ? <span className="spinner" /> : (
                  <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                )}
                {loading ? 'Класифікую...' : 'Класифікувати'}
              </button>
              <button className="btn btn-secondary" onClick={handleClear} disabled={loading || !text}>
                Очистити
              </button>
            </div>

            {/* v2.0: Пакетна класифікація з файлу */}
            <div style={{
              padding: 12,
              border: '1px dashed var(--border)',
              borderRadius: 8,
              backgroundColor: 'var(--bg-secondary, #f9fafb)',
            }}>
              <div className="form-label" style={{ marginBottom: 8 }}>
                📁 Пакетна класифікація з файлу <span style={{ fontSize: 11, opacity: 0.7 }}>(v2.0)</span>
              </div>
              <input
                type="file"
                accept=".json,.csv,.txt"
                onChange={handleFileUpload}
                disabled={batchLoading || !modelTrained}
                style={{ fontSize: 13 }}
              />
              <div className="form-hint" style={{ marginTop: 6 }}>
                Підтримує: .json (масив рядків), .csv (перший стовпець), .txt (один текст на рядок). Макс. 50 текстів, 1 МБ.
              </div>
              {batchLoading && <div style={{ marginTop: 8 }}><span className="spinner dark" /> Обробка...</div>}
              {batchResults && (
                <div style={{ marginTop: 10, fontSize: 13 }}>
                  ✅ Оброблено: <b>{batchResults.successful}</b> з {batchResults.total}
                  {batchResults.failed > 0 && <span style={{ color: 'var(--danger)' }}> · Помилок: {batchResults.failed}</span>}
                </div>
              )}
            </div>

            {/* Examples */}
            <div>
              <div className="form-label" style={{ marginBottom: 8 }}>Приклади звернень:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {EXAMPLES.map((ex, i) => (
                  <button
                    key={i}
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleExample(ex)}
                    style={{ fontSize: 12 }}
                  >
                    <span className={`badge badge-${ex.category}`} style={{ padding: '1px 6px', fontSize: 10 }}>
                      {CATEGORY_CONFIG[ex.category]?.label}
                    </span>
                    {ex.text.slice(0, 28)}…
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Result Panel */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Результат класифікації
            </span>
          </div>
          <div className="card-body">
            {!result ? (
              <div className="empty-state">
                <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                <h3>Очікую текст</h3>
                <p>Введіть текст звернення і натисніть «Класифікувати»</p>
              </div>
            ) : (
              <ResultView result={result} />
            )}
          </div>
        </div>
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="card mt-4">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Історія сесії
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => setHistory([])}>Очистити</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Текст</th>
                  <th>Категорія</th>
                  <th>Впевненість</th>
                  <th>Час</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item, i) => {
                  const cfg = CATEGORY_CONFIG[item.result.category];
                  return (
                    <tr key={i} style={{ cursor: 'pointer' }} onClick={() => { setText(item.text); setResult(item.result); }}>
                      <td className="truncate" style={{ maxWidth: 260 }}>{item.text}</td>
                      <td><span className={`badge badge-${item.result.category}`}>{cfg?.label}</span></td>
                      <td><strong>{Math.round(item.result.confidence * 100)}%</strong></td>
                      <td className="text-muted text-sm">{item.time.toLocaleTimeString('uk-UA')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function ResultView({ result }) {
  const cfg = CATEGORY_CONFIG[result.category] || { label: result.category, color: '#888', bg: '#eee', border: '#ddd' };
  const confidence = Math.round(result.confidence * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Main result */}
      <div style={{
        padding: 20, borderRadius: 12,
        background: cfg.bg, border: `1.5px solid ${cfg.border}`,
        textAlign: 'center',
      }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: cfg.color, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
          Тип звернення
        </div>
        <div style={{ fontSize: 26, fontWeight: 700, color: cfg.color, marginBottom: 6 }}>
          {cfg.label}
        </div>
        <div style={{ fontSize: 38, fontWeight: 800, color: cfg.color }}>
          {confidence}%
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
          впевненість класифікатора
        </div>
        {result.lowConfidence && (
          <div style={{ marginTop: 12, padding: '6px 12px', background: '#FFFBEB', borderRadius: 8, fontSize: 12, color: '#92400E' }}>
            ⚠️ Низька впевненість — рекомендуємо перевірити вручну
          </div>
        )}
      </div>

      {/* Probabilities */}
      <div>
        <div className="form-label" style={{ marginBottom: 10 }}>Ймовірності по категоріям:</div>
        {result.probabilitiesLabeled?.map((item) => (
          <div key={item.category} className="confidence-item">
            <span className="confidence-label">
              <span className={`badge badge-${item.category}`} style={{ fontSize: 11 }}>{item.label}</span>
            </span>
            <div className="confidence-bar-wrap">
              <div className="progress-bar">
                <div className="progress-fill" style={{
                  width: `${Math.round(item.probability * 100)}%`,
                  background: item.color,
                }} />
              </div>
            </div>
            <span className="confidence-value">{Math.round(item.probability * 100)}%</span>
          </div>
        ))}
      </div>

      {/* Token info */}
      {result.tokens && (
        <div>
          <div className="form-label" style={{ marginBottom: 8 }}>
            Ключові слова ({result.tokenCount}):
          </div>
          <div className="feature-chips">
            {result.tokens.slice(0, 12).map((tok, i) => (
              <span key={i} className="feature-chip">{tok}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
