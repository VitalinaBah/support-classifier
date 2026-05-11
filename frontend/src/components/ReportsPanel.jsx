import { useState, useEffect } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line,
} from 'recharts';
import { getReport, getLogs, clearHistory, downloadExport } from '../api/api';

const COLORS = {
  technical: '#3B82F6',
  financial: '#10B981',
  informational: '#F59E0B',
};
const LABELS = {
  technical: 'Технічне',
  financial: 'Фінансове',
  informational: 'Інформаційне',
};

export default function ReportsPanel() {
  const [tab, setTab] = useState('overview');
  const [report, setReport] = useState(null);
  const [logs, setLogs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadReport();
  }, []);

  useEffect(() => {
    if (tab === 'logs' && !logs) loadLogs();
  }, [tab]);

  const loadReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getReport();
      setReport(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async () => {
    try {
      const res = await getLogs(200);
      setLogs(res.data);
    } catch (e) {
      setError(e.message);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Очистити всю історію класифікацій?')) return;
    try {
      await clearHistory();
      loadReport();
    } catch (e) {
      setError(e.message);
    }
  };

  if (loading) {
    return <div className="empty-state" style={{ marginTop: 60 }}>
      <div className="spinner dark" style={{ width: 32, height: 32, marginBottom: 16 }} />
      <p>Завантаження звіту...</p>
    </div>;
  }

  if (error) {
    return <div className="alert alert-error">
      <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
      </svg>
      {error}
    </div>;
  }

  const pieData = report ? Object.entries(report.categoryDistribution || {})
    .filter(([, v]) => v > 0)
    .map(([key, val]) => ({ name: LABELS[key] || key, value: val, key })) : [];

  const barMetrics = report?.modelStatus?.metadata ? [
    { name: 'Accuracy', value: Math.round((report.modelStatus.metadata.accuracy || 0) * 100) },
    { name: 'Macro F1', value: Math.round((report.modelStatus.metadata.macroF1 || 0) * 100) },
  ] : [];

  const confBarData = report ? Object.entries(LABELS).map(([key, label]) => ({
    name: label,
    value: Math.round((report.avgConfidenceByCategory?.[key] || 0) * 100),
    color: COLORS[key],
  })) : [];

  const timelineData = (report?.timeline || []).map(t => ({
    date: t.date.slice(5),
    Технічне: t.technical || 0,
    Фінансове: t.financial || 0,
    Інформаційне: t.informational || 0,
    total: t.total,
  }));

  const confRanges = report?.confidenceRanges ? Object.entries(report.confidenceRanges).map(([k, v]) => ({
    name: k, value: v,
  })) : [];

  return (
    <div>
      <div className="section-title">Звіти та аналітика</div>
      <div className="section-subtitle">
        Детальна статистика роботи класифікатора з графіками та метриками
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <div className="tabs" style={{ margin: 0 }}>
          {[
            { id: 'overview', label: 'Огляд' },
            { id: 'timeline', label: 'Динаміка' },
            { id: 'accuracy', label: 'Точність' },
            { id: 'logs', label: 'Логи' },
          ].map(t => (
            <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={loadReport}>Оновити</button>
          {/* v2.0: Кнопки експорту */}
          <button className="btn btn-secondary btn-sm" title="Експортувати історію в JSON"
            onClick={() => downloadExport('history', 'json')}>
            ⬇ Історія JSON
          </button>
          <button className="btn btn-secondary btn-sm" title="Експортувати історію в CSV"
            onClick={() => downloadExport('history', 'csv')}>
            ⬇ Історія CSV
          </button>
          <button className="btn btn-secondary btn-sm" title="Експортувати звіт з метриками в JSON"
            onClick={() => downloadExport('report', 'json')}>
            ⬇ Звіт JSON
          </button>
          <button className="btn btn-secondary btn-sm" title="Експортувати звіт з метриками в CSV"
            onClick={() => downloadExport('report', 'csv')}>
            ⬇ Звіт CSV
          </button>
          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={handleClearHistory}>
            Очистити історію
          </button>
        </div>
      </div>
      <div style={{ marginBottom: 24 }} />

      {/* ── Overview ── */}
      {tab === 'overview' && (
        <div>
          {/* Summary Cards */}
          <div className="stats-grid" style={{ marginBottom: 24 }}>
            <MiniCard label="Класифіковано" value={report?.stats?.total || 0} color="#2563EB" />
            <MiniCard label="Точність моделі" value={`${Math.round((report?.modelStatus?.metadata?.accuracy || 0) * 100)}%`} color="#10B981" />
            <MiniCard label="Середня впевненість" value={`${Math.round((report?.stats?.avgConfidence || 0) * 100)}%`} color="#F59E0B" />
            <MiniCard label="Macro F1" value={`${Math.round((report?.modelStatus?.metadata?.macroF1 || 0) * 100)}%`} color="#8B5CF6" />
          </div>

          <div className="grid-2">
            {/* Pie Chart */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Розподіл по категоріям</span>
              </div>
              <div className="card-body">
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4} dataKey="value">
                        {pieData.map((entry) => (
                          <Cell key={entry.key} fill={COLORS[entry.key] || '#888'} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value, name) => [value, name]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="Немає даних класифікацій" />
                )}
              </div>
            </div>

            {/* Confidence by Category */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Середня впевненість по категоріям</span>
              </div>
              <div className="card-body">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={confBarData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                    <Tooltip formatter={(v) => [`${v}%`, 'Впевненість']} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {confBarData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Confidence ranges */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Розподіл рівнів впевненості</span>
              </div>
              <div className="card-body">
                {confRanges.some(r => r.value > 0) ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={confRanges} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="value" name="Кількість" radius={[4, 4, 0, 0]}
                        fill="#6366F1" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyChart message="Немає даних" />
                )}
              </div>
            </div>

            {/* Info */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Деталі звіту</span>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                <InfoRow2 label="Згенеровано" value={report?.generatedAt ? new Date(report.generatedAt).toLocaleString('uk-UA') : '—'} />
                <InfoRow2 label="Версія програми" value={report?.config ? '1.0.0' : '—'} />
                <InfoRow2 label="Алгоритм" value="TF-IDF + Naive Bayes" />
                <InfoRow2 label="Мін. впевненість" value={`${Math.round((report?.config?.minConfidence || 0) * 100)}%`} />
                <InfoRow2 label="Словниковий запас" value={`${report?.modelStatus?.vocabularySize || 0} термінів`} />
                <InfoRow2 label="Навчальна вибірка" value={`${report?.modelStatus?.metadata?.trainSize || 0} прикл.`} />
                <InfoRow2 label="Тестова вибірка" value={`${report?.modelStatus?.metadata?.testSize || 0} прикл.`} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Timeline ── */}
      {tab === 'timeline' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">Активність за останні 14 днів</span>
          </div>
          <div className="card-body">
            {timelineData.some(t => t.total > 0) ? (
              <ResponsiveContainer width="100%" height={360}>
                <LineChart data={timelineData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="Технічне" stroke={COLORS.technical} strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Фінансове" stroke={COLORS.financial} strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Інформаційне" stroke={COLORS.informational} strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart message="Недостатньо даних для побудови графіку. Класифікуйте кілька звернень." />
            )}
          </div>
        </div>
      )}

      {/* ── Accuracy ── */}
      {tab === 'accuracy' && (
        <div>
          {barMetrics.length > 0 ? (
            <div className="grid-2">
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Метрики моделі</span>
                </div>
                <div className="card-body">
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={barMetrics} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                      <XAxis dataKey="name" tick={{ fontSize: 13 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                      <Tooltip formatter={(v) => [`${v}%`]} />
                      <Bar dataKey="value" name="Значення" radius={[4, 4, 0, 0]} fill="#2563EB" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <span className="card-title">Розшифровка метрик</span>
                </div>
                <div className="card-body" style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <MetricExplain title="Accuracy (Точність)" value={`${Math.round((report?.modelStatus?.metadata?.accuracy || 0) * 100)}%`}
                    desc="Відсоток правильно класифікованих звернень від загальної кількості тестових." color="#2563EB" />
                  <MetricExplain title="Macro F1" value={`${Math.round((report?.modelStatus?.metadata?.macroF1 || 0) * 100)}%`}
                    desc="Середнє гармонічне Precision і Recall по всіх категоріях (збалансована оцінка)." color="#8B5CF6" />
                  <div className="divider" />
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    Навчальна вибірка: <strong>{report?.modelStatus?.metadata?.trainSize}</strong> прикл. |
                    Тестова: <strong>{report?.modelStatus?.metadata?.testSize}</strong> прикл.
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="alert alert-warning">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              Модель не навчена. Перейдіть до розділу «Навчання».
            </div>
          )}
        </div>
      )}

      {/* ── Logs ── */}
      {tab === 'logs' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Системні логи
            </span>
          </div>
          <div className="card-body">
            {logs ? (
              <>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Показано останніх {logs.logs?.length} записів
                  </span>
                </div>
                <div className="log-viewer">
                  {(logs.logs || []).length === 0 ? (
                    <span style={{ color: '#6B7280' }}>Логи порожні</span>
                  ) : (
                    [...(logs.logs || [])].reverse().map((line, i) => (
                      <div key={i} className={`log-line ${line.includes('[ERROR]') ? 'error' : line.includes('[WARN]') ? 'warn' : 'info'}`}>
                        {line}
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="empty-state"><div className="spinner dark" /><p style={{ marginTop: 12 }}>Завантаження...</p></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniCard({ label, value, color }) {
  return (
    <div className="stat-card">
      <div className="stat-card-value" style={{ color }}>{value}</div>
      <div className="stat-card-label">{label}</div>
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <div className="empty-state">
      <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
        <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
      <p>{message}</p>
    </div>
  );
}

function InfoRow2({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span style={{ fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function MetricExplain({ title, value, desc, color }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontWeight: 600 }}>{title}</span>
        <span style={{ fontWeight: 700, color }}>{value}</span>
      </div>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{desc}</div>
    </div>
  );
}
