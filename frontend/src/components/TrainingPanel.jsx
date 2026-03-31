import { useState, useEffect } from 'react';
import { trainModel, getModelStatus, getTrainingData, addTrainingSample, deleteTrainingSample, getTopFeatures } from '../api/api';

const CATEGORIES = [
  { value: 'technical', label: 'Технічне', color: '#3B82F6' },
  { value: 'financial', label: 'Фінансове', color: '#10B981' },
  { value: 'informational', label: 'Інформаційне', color: '#F59E0B' },
];

export default function TrainingPanel({ onTrained }) {
  const [tab, setTab] = useState('train');
  const [training, setTraining] = useState(false);
  const [trainResult, setTrainResult] = useState(null);
  const [error, setError] = useState(null);
  const [modelStatus, setModelStatus] = useState(null);

  const [dataStats, setDataStats] = useState(null);
  const [samples, setSamples] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState('technical');
  const [addingError, setAddingError] = useState(null);
  const [addingSuccess, setAddingSuccess] = useState(false);
  const [adding, setAdding] = useState(false);

  const [features, setFeatures] = useState(null);

  useEffect(() => {
    loadStatus();
    if (tab === 'data') loadData();
    if (tab === 'features') loadFeatures();
  }, [tab]);

  const loadStatus = async () => {
    try {
      const res = await getModelStatus();
      setModelStatus(res.data);
    } catch {}
  };

  const loadData = async () => {
    setLoadingData(true);
    try {
      const res = await getTrainingData();
      setSamples(res.data.samples || []);
      setDataStats(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingData(false);
    }
  };

  const loadFeatures = async () => {
    try {
      const res = await getTopFeatures(12);
      setFeatures(res.data);
    } catch {}
  };

  const handleTrain = async () => {
    setTraining(true);
    setError(null);
    setTrainResult(null);
    try {
      const res = await trainModel();
      setTrainResult(res.data);
      onTrained && onTrained();
      await loadStatus();
    } catch (e) {
      setError(e.message);
    } finally {
      setTraining(false);
    }
  };

  const handleAddSample = async () => {
    if (!newText.trim() || newText.trim().length < 5) {
      setAddingError('Текст занадто короткий (мінімум 5 символів).');
      return;
    }
    setAdding(true);
    setAddingError(null);
    try {
      await addTrainingSample(newText, newCategory);
      setNewText('');
      setAddingSuccess(true);
      setTimeout(() => setAddingSuccess(false), 3000);
      if (tab === 'data') loadData();
    } catch (e) {
      setAddingError(e.message);
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteSample = async (index) => {
    if (!window.confirm('Видалити цей приклад?')) return;
    try {
      await deleteTrainingSample(index);
      loadData();
    } catch (e) {
      setError(e.message);
    }
  };

  const pct = (n, total) => total > 0 ? Math.round((n / total) * 100) : 0;

  return (
    <div>
      <div className="section-title">Навчання моделі</div>
      <div className="section-subtitle">
        Multinomial Naive Bayes з TF-IDF векторизацією — навчання, перегляд даних, оцінка точності.
      </div>

      <div className="tabs">
        {[
          { id: 'train', label: 'Навчання' },
          { id: 'data', label: 'Навчальні дані' },
          { id: 'features', label: 'Ключові ознаки' },
        ].map(t => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── TAB: Train ── */}
      {tab === 'train' && (
        <div>
          {/* Current status */}
          <div className="card mb-4">
            <div className="card-header">
              <span className="card-title">
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Поточний стан моделі
              </span>
            </div>
            <div className="card-body">
              {modelStatus ? (
                <div className="grid-2">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <StatusRow label="Навчена" value={modelStatus.trained ? '✅ Так' : '❌ Ні'} />
                    <StatusRow label="Словник" value={`${modelStatus.vocabularySize} термінів`} />
                    <StatusRow label="Категорії" value={modelStatus.categories?.length || 0} />
                    {modelStatus.metadata && (
                      <>
                        <StatusRow label="Навчальна вибірка" value={`${modelStatus.metadata.trainSize} прикл.`} />
                        <StatusRow label="Тестова вибірка" value={`${modelStatus.metadata.testSize} прикл.`} />
                      </>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {modelStatus.metadata && (
                      <>
                        <StatusRow label="Точність (Accuracy)" value={`${Math.round((modelStatus.metadata.accuracy || 0) * 100)}%`} bold />
                        <StatusRow label="Macro F1" value={`${Math.round((modelStatus.metadata.macroF1 || 0) * 100)}%`} bold />
                        <StatusRow label="Навчено" value={modelStatus.metadata.trainedAt ? new Date(modelStatus.metadata.trainedAt).toLocaleString('uk-UA') : '—'} />
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="empty-state"><div className="spinner dark" /></div>
              )}
            </div>
          </div>

          {error && (
            <div className="alert alert-error mb-4">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
              </svg>
              {error}
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <span className="card-title">
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Запуск навчання
              </span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="alert alert-info">
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
                </svg>
                <div>
                  Модель навчається на 75 підготовлених прикладах (25 на кожну категорію).
                  Для оцінки використовується <strong>20% тестова вибірка</strong>.
                  Навчання займає кілька секунд.
                </div>
              </div>

              <button
                className={`btn btn-primary btn-lg ${training ? 'btn-loading' : ''}`}
                onClick={handleTrain}
                disabled={training}
                style={{ alignSelf: 'flex-start' }}
              >
                {training ? <span className="spinner" /> : (
                  <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                )}
                {training ? 'Навчаю модель...' : 'Навчити модель'}
              </button>

              {/* Training result */}
              {trainResult && <TrainResultView result={trainResult} />}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: Data ── */}
      {tab === 'data' && (
        <div>
          {/* Add sample */}
          <div className="card mb-4">
            <div className="card-header">
              <span className="card-title">
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M12 4v16m8-8H4" />
                </svg>
                Додати навчальний приклад
              </span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Текст звернення</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 80 }}
                    placeholder="Введіть текст нового навчального прикладу..."
                    value={newText}
                    onChange={e => { setNewText(e.target.value); setAddingError(null); }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Категорія</label>
                  <select
                    className="select"
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                  >
                    {CATEGORIES.map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                  <span className="form-hint">Оберіть правильну категорію для цього прикладу</span>
                </div>
              </div>
              {addingError && <div className="alert alert-error">{addingError}</div>}
              {addingSuccess && (
                <div className="alert alert-success">
                  <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                  Приклад успішно додано! Перенавчіть модель для застосування змін.
                </div>
              )}
              <button
                className={`btn btn-success ${adding ? 'btn-loading' : ''}`}
                onClick={handleAddSample}
                disabled={adding}
                style={{ alignSelf: 'flex-start' }}
              >
                {adding ? <span className="spinner" /> : (
                  <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M12 4v16m8-8H4" />
                  </svg>
                )}
                Додати приклад
              </button>
            </div>
          </div>

          {/* Samples table */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Навчальні дані ({samples.length} прикладів)
              </span>
              <button className="btn btn-secondary btn-sm" onClick={loadData} disabled={loadingData}>
                Оновити
              </button>
            </div>
            {dataStats && (
              <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', gap: 16 }}>
                {CATEGORIES.map(cat => (
                  <span key={cat.value} style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: cat.color, display: 'inline-block' }} />
                    {cat.label}: <strong>{dataStats.byCategory?.[cat.value] || 0}</strong>
                  </span>
                ))}
              </div>
            )}
            {loadingData ? (
              <div className="empty-state"><div className="spinner dark" /></div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Текст звернення</th>
                      <th>Категорія</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {samples.map((s, i) => (
                      <tr key={i}>
                        <td className="text-muted text-sm">{i + 1}</td>
                        <td>{s.text}</td>
                        <td><span className={`badge badge-${s.category}`}>
                          {CATEGORIES.find(c => c.value === s.category)?.label || s.category}
                        </span></td>
                        <td>
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--danger)' }}
                            onClick={() => handleDeleteSample(i)}
                          >
                            <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{width:14,height:14}}>
                              <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: Features ── */}
      {tab === 'features' && (
        <div>
          {features ? (
            <div className="grid-3">
              {Object.entries(features).map(([cat, words]) => {
                const cfg = CATEGORIES.find(c => c.value === cat);
                return (
                  <div className="card" key={cat}>
                    <div className="card-header">
                      <span className="card-title">{cfg?.label || cat}</span>
                    </div>
                    <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {words.map((w, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 20, fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>{i + 1}.</span>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                              <span style={{ fontSize: 13, fontWeight: 500 }}>{w.word}</span>
                              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{w.weight.toFixed(3)}</span>
                            </div>
                            <div className="progress-bar" style={{ height: 4 }}>
                              <div className="progress-fill" style={{
                                width: `${(w.weight / words[0].weight) * 100}%`,
                                background: cfg?.color || '#888',
                              }} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="alert alert-warning">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Модель не навчена. Спочатку навчіть модель на вкладці «Навчання».
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusRow({ label, value, bold }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span style={{ fontWeight: bold ? 700 : 500, color: 'var(--text-primary)' }}>{value}</span>
    </div>
  );
}

function TrainResultView({ result }) {
  const { evaluation, trainSize, testSize } = result;
  const categories = evaluation ? Object.keys(evaluation.metrics || {}) : [];
  const catLabels = { technical: 'Технічне', financial: 'Фінансове', informational: 'Інформаційне' };

  return (
    <div>
      <div className="alert alert-success mb-4">
        <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <div>
          <strong>Модель успішно навчена!</strong>{' '}
          Навчальна вибірка: {trainSize} прикл. | Тестова: {testSize} прикл.
        </div>
      </div>

      {evaluation && (
        <div className="grid-2">
          {/* Overall metrics */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Загальні метрики</span>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <MetricBar label="Accuracy" value={evaluation.accuracy} color="#2563EB" />
                <MetricBar label="Macro Precision" value={evaluation.macroAvg?.precision} color="#10B981" />
                <MetricBar label="Macro Recall" value={evaluation.macroAvg?.recall} color="#F59E0B" />
                <MetricBar label="Macro F1" value={evaluation.macroAvg?.f1} color="#8B5CF6" />
              </div>
              <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-secondary)' }}>
                Правильно: {evaluation.correct} / {evaluation.total}
              </div>
            </div>
          </div>

          {/* Per-category metrics */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Метрики по категоріям</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Категорія</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map(cat => {
                    const m = evaluation.metrics[cat];
                    return (
                      <tr key={cat}>
                        <td><span className={`badge badge-${cat}`}>{catLabels[cat] || cat}</span></td>
                        <td><strong>{Math.round(m.precision * 100)}%</strong></td>
                        <td><strong>{Math.round(m.recall * 100)}%</strong></td>
                        <td><strong>{Math.round(m.f1 * 100)}%</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Confusion Matrix */}
          {evaluation.confusionMatrix && (
            <div className="card" style={{ gridColumn: '1 / -1' }}>
              <div className="card-header">
                <span className="card-title">Матриця помилок (Confusion Matrix)</span>
              </div>
              <div className="card-body">
                <ConfusionMatrix matrix={evaluation.confusionMatrix} categories={categories} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MetricBar({ label, value, color }) {
  const pct = Math.round((value || 0) * 100);
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: 13 }}>
        <span style={{ fontWeight: 500 }}>{label}</span>
        <span style={{ fontWeight: 700, color }}>{pct}%</span>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function ConfusionMatrix({ matrix, categories }) {
  const labels = { technical: 'Техн.', financial: 'Фін.', informational: 'Інформ.' };
  const maxVal = Math.max(...categories.flatMap(a => categories.map(p => matrix[a]?.[p] || 0)));

  return (
    <div>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
        Рядки — фактична категорія, стовпці — передбачена категорія
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 4 }}>
          <thead>
            <tr>
              <th style={{ padding: '4px 8px', fontSize: 11 }}>Факт \ Прогноз</th>
              {categories.map(cat => (
                <th key={cat} style={{ padding: '4px 8px', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {labels[cat] || cat}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categories.map(actual => (
              <tr key={actual}>
                <td style={{ padding: '4px 8px', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                  {labels[actual] || actual}
                </td>
                {categories.map(predicted => {
                  const val = matrix[actual]?.[predicted] || 0;
                  const isCorrect = actual === predicted;
                  const intensity = maxVal > 0 ? val / maxVal : 0;
                  const bg = isCorrect
                    ? `rgba(16, 185, 129, ${0.15 + intensity * 0.7})`
                    : val > 0 ? `rgba(239, 68, 68, ${0.1 + intensity * 0.6})` : '#F9FAFB';
                  return (
                    <td key={predicted} style={{ padding: 4 }}>
                      <div style={{
                        width: 64, height: 52,
                        background: bg,
                        borderRadius: 6,
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center',
                        fontSize: 20, fontWeight: 700,
                        color: isCorrect ? '#065F46' : val > 0 ? '#991B1B' : 'var(--text-muted)',
                      }}>
                        {val}
                        {isCorrect && <span style={{ fontSize: 9, fontWeight: 400, color: '#065F46' }}>правильно</span>}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
