import { useState, useEffect } from 'react';
import { getStats, getModelStatus } from '../api/api';

const CATEGORY_CONFIG = {
  technical: { label: 'Технічне', color: '#3B82F6', bg: '#EFF6FF' },
  financial: { label: 'Фінансове', color: '#10B981', bg: '#ECFDF5' },
  informational: { label: 'Інформаційне', color: '#F59E0B', bg: '#FFFBEB' },
};

export default function Dashboard({ onNavigate, modelTrained }) {
  const [stats, setStats] = useState(null);
  const [modelStatus, setModelStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, statusRes] = await Promise.all([getStats(), getModelStatus()]);
      setStats(statsRes.data);
      setModelStatus(statusRes.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const total = stats?.total || 0;
  const avgConf = stats ? Math.round((stats.avgConfidence || 0) * 100) : 0;

  return (
    <div>
      <div className="section-title">Огляд системи</div>
      <div className="section-subtitle">
        Статус класифікатора звернень служби підтримки на основі TF-IDF + Naive Bayes
      </div>

      {error && (
        <div className="alert alert-error mb-4">
          <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
          </svg>
          {error}
        </div>
      )}

      {/* Stat Cards */}
      <div className="stats-grid">
        <StatCard
          icon={<svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>}
          iconBg="#EFF6FF" iconColor="#2563EB"
          value={loading ? '—' : total}
          label="Класифіковано звернень"
          sub="загальна кількість"
        />
        <StatCard
          icon={<svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>}
          iconBg={modelTrained ? '#ECFDF5' : '#FFFBEB'}
          iconColor={modelTrained ? '#10B981' : '#F59E0B'}
          value={loading ? '—' : (modelTrained ? 'Активна' : 'Не навчена')}
          label="Статус моделі"
          sub={modelStatus?.metadata ? `Точність: ${Math.round((modelStatus.metadata.accuracy || 0) * 100)}%` : 'Потрібне навчання'}
        />
        <StatCard
          icon={<svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
          iconBg="#EEF2FF" iconColor="#6366F1"
          value={loading ? '—' : `${avgConf}%`}
          label="Середня впевненість"
          sub="по всім класифікаціям"
        />
        <StatCard
          icon={<svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>}
          iconBg="#FFF7ED" iconColor="#EA580C"
          value={loading ? '—' : (modelStatus?.vocabularySize || 0)}
          label="Словниковий запас"
          sub="унікальних термінів"
        />
      </div>

      {/* Main grid */}
      <div className="grid-2">
        {/* Category Distribution */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" /><path d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
              </svg>
              Розподіл по категоріям
            </span>
            <button className="btn btn-ghost btn-sm" onClick={loadData}>
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{width:14,height:14}}>
                <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
          <div className="card-body">
            {loading ? (
              <div className="empty-state"><div className="spinner dark" /><p style={{marginTop:12}}>Завантаження...</p></div>
            ) : total === 0 ? (
              <div className="empty-state">
                <svg fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                <h3>Немає даних</h3>
                <p>Спочатку класифікуйте кілька звернень</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
                  const count = stats?.byCategory?.[key] || 0;
                  const pct = total > 0 ? (count / total) * 100 : 0;
                  return (
                    <div key={key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: 14, fontWeight: 500 }}>{cfg.label}</span>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {count} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${pct}%`, background: cfg.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Model Info */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
              </svg>
              Інформація про модель
            </span>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <InfoRow label="Алгоритм" value="Multinomial Naive Bayes" />
              <InfoRow label="Векторизація" value="TF-IDF (згладжування Лапласа)" />
              <InfoRow label="Статус" value={modelTrained ? '✅ Навчена' : '⚠️ Не навчена'} />
              {modelStatus?.metadata && (
                <>
                  <InfoRow label="Навчальна вибірка" value={`${modelStatus.metadata.trainSize} прикладів`} />
                  <InfoRow label="Тестова вибірка" value={`${modelStatus.metadata.testSize} прикладів`} />
                  <InfoRow label="Точність" value={`${Math.round((modelStatus.metadata.accuracy || 0) * 100)}%`} />
                  <InfoRow label="Macro F1" value={`${Math.round((modelStatus.metadata.macroF1 || 0) * 100)}%`} />
                  <InfoRow label="Навчено" value={new Date(modelStatus.metadata.trainedAt).toLocaleString('uk-UA')} />
                </>
              )}
              <InfoRow label="Словник" value={`${modelStatus?.vocabularySize || 0} термінів`} />
              <InfoRow label="Категорії" value={modelStatus?.categories?.join(', ') || '—'} />
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      {!modelTrained && (
        <div className="alert alert-warning mt-4">
          <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" style={{width:18,height:18,flexShrink:0}}>
            <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <strong>Модель не навчена!</strong> Перейдіть до розділу{' '}
            <button className="btn btn-ghost btn-sm" style={{padding:'0 4px', display:'inline'}} onClick={() => onNavigate('training')}>
              «Навчання»
            </button>{' '}
            щоб навчити класифікатор на наявних даних.
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {stats?.recentActivity?.length > 0 && (
        <div className="card mt-4">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Останні класифікації
            </span>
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
                {stats.recentActivity.slice(0, 5).map((entry) => {
                  const cfg = CATEGORY_CONFIG[entry.category] || { label: entry.category, color: '#888', bg: '#eee' };
                  return (
                    <tr key={entry.id}>
                      <td className="truncate" style={{ maxWidth: 280 }}>{entry.text}</td>
                      <td>
                        <span className={`badge badge-${entry.category}`}>{cfg.label}</span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{Math.round((entry.confidence || 0) * 100)}%</span>
                      </td>
                      <td className="text-muted text-sm">
                        {new Date(entry.timestamp).toLocaleTimeString('uk-UA')}
                      </td>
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

function StatCard({ icon, iconBg, iconColor, value, label, sub }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <div>
          <div className="stat-card-value">{value}</div>
          <div className="stat-card-label">{label}</div>
        </div>
        <div className="stat-card-icon" style={{ background: iconBg, color: iconColor }}>
          {icon}
        </div>
      </div>
      {sub && <div className="stat-card-sub">{sub}</div>}
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14 }}>
      <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{value}</span>
    </div>
  );
}
