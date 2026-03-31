import { useState, useEffect } from 'react';
import { getConfig, updateConfig } from '../api/api';

export default function SettingsPanel() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const [minConfidence, setMinConfidence] = useState(0.25);
  const [language, setLanguage] = useState('uk');
  const [accentColor, setAccentColor] = useState('#2563EB');

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await getConfig();
      const cfg = res.data;
      setConfig(cfg);
      setMinConfidence(cfg.minConfidence || 0.25);
      setLanguage(cfg.ui?.language || 'uk');
      setAccentColor(cfg.ui?.accentColor || '#2563EB');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const val = parseFloat(minConfidence);
      if (isNaN(val) || val < 0 || val > 1) {
        throw new Error('Мінімальна впевненість має бути від 0 до 1 (наприклад: 0.25)');
      }
      await updateConfig({
        minConfidence: val,
        ui: { language, accentColor },
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      loadConfig();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="empty-state"><div className="spinner dark" /></div>;
  }

  return (
    <div>
      <div className="section-title">Налаштування програми</div>
      <div className="section-subtitle">
        Конфігурація зберігається у файлі <code className="code">config.json</code> на сервері
      </div>

      {error && (
        <div className="alert alert-error mb-4">
          <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
          </svg>
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success mb-4">
          <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path d="M5 13l4 4L19 7" />
          </svg>
          Налаштування збережено успішно!
        </div>
      )}

      <div className="grid-2">
        {/* App Info */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
              </svg>
              Інформація про програму
            </span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
            <SettingRow label="Назва" value={config?.name || 'Support Classifier'} />
            <SettingRow label="Версія" value={config?.version || '1.0.0'} />
            <SettingRow label="Алгоритм" value="TF-IDF + Naive Bayes" />
            <SettingRow label="Мова інтерфейсу" value={config?.ui?.language === 'uk' ? 'Українська' : 'English'} />
            <div className="divider" />
            <SettingRow label="Категорії" value={config?.categories?.join(', ')} />
            <SettingRow label="Мін. впевненість (поточна)" value={`${Math.round((config?.minConfidence || 0) * 100)}%`} />
            <div className="divider" />
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Конфігурація: <code className="code">backend/config.json</code><br />
              Модель: <code className="code">backend/models/classifier_model.json</code><br />
              Логи: <code className="code">backend/logs/app.log</code><br />
              Дані: <code className="code">backend/data/trainingData.json</code>
            </div>
          </div>
        </div>

        {/* Editable settings */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              Редагування налаштувань
            </span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Min confidence */}
            <div className="form-group">
              <label className="form-label">Мінімальна впевненість класифікатора</label>
              <input
                type="number"
                className="input"
                min="0" max="1" step="0.05"
                value={minConfidence}
                onChange={e => setMinConfidence(e.target.value)}
              />
              <span className="form-hint">
                Значення від 0 до 1. При впевненості нижче цього порогу — показується попередження.
                Поточне: {Math.round(minConfidence * 100)}%
              </span>
            </div>

            {/* Language */}
            <div className="form-group">
              <label className="form-label">Мова інтерфейсу</label>
              <select className="select" value={language} onChange={e => setLanguage(e.target.value)}>
                <option value="uk">🇺🇦 Українська</option>
                <option value="en">🇺🇸 English</option>
              </select>
              <span className="form-hint">Мова мітетних підписів у додатку</span>
            </div>

            {/* Accent color */}
            <div className="form-group">
              <label className="form-label">Акцентний колір інтерфейсу</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <input
                  type="color"
                  value={accentColor}
                  onChange={e => setAccentColor(e.target.value)}
                  style={{ width: 48, height: 38, padding: 2, border: '1.5px solid var(--border)', borderRadius: 6, cursor: 'pointer', background: 'transparent' }}
                />
                <input
                  type="text"
                  className="input"
                  value={accentColor}
                  onChange={e => setAccentColor(e.target.value)}
                  style={{ flex: 1 }}
                  placeholder="#2563EB"
                />
              </div>
              <span className="form-hint">HEX-колір для виділення активних елементів</span>
            </div>

            <div className="divider" />

            <button
              className={`btn btn-primary ${saving ? 'btn-loading' : ''}`}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? <span className="spinner" /> : (
                <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
              )}
              {saving ? 'Зберігаю...' : 'Зберегти налаштування'}
            </button>
          </div>
        </div>

        {/* Categories info */}
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <div className="card-header">
            <span className="card-title">
              <svg fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
              Категорії класифікатора
            </span>
          </div>
          <div className="card-body">
            <div className="grid-3">
              <CategoryCard
                name="Технічне"
                color="#3B82F6"
                bg="#EFF6FF"
                icon="🔧"
                desc="Технічні проблеми з програмним або апаратним забезпеченням: помилки, збої, несправності, встановлення, підключення."
                examples={['Не можу увійти — помилка 404', 'Додаток вилітає при запуску', 'Проблема з підключенням']}
              />
              <CategoryCard
                name="Фінансове"
                color="#10B981"
                bg="#ECFDF5"
                icon="💳"
                desc="Питання оплати, повернення коштів, транзакцій, рахунків, тарифних планів та підписок."
                examples={['Поверніть кошти за покупку', 'Двічі списали за замовлення', 'Як змінити спосіб оплати']}
              />
              <CategoryCard
                name="Інформаційне"
                color="#F59E0B"
                bg="#FFFBEB"
                icon="📖"
                desc="Загальні запити про послуги, функції, умови використання, інструкції та налаштування."
                examples={['Як змінити пароль?', 'Які функції в базовому плані?', 'Де знайти документацію?']}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
      <span style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>{label}</span>
      <span style={{ fontWeight: 500, textAlign: 'right' }}>{value}</span>
    </div>
  );
}

function CategoryCard({ name, color, bg, icon, desc, examples }) {
  return (
    <div style={{
      padding: 18, borderRadius: 12,
      background: bg, border: `1.5px solid ${color}30`,
    }}>
      <div style={{ fontSize: 24, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color, marginBottom: 6 }}>{name}</div>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 12 }}>{desc}</div>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Приклади:</div>
      {examples.map((ex, i) => (
        <div key={i} style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '3px 0', borderTop: i > 0 ? '1px solid ' + color + '20' : 'none' }}>
          • {ex}
        </div>
      ))}
    </div>
  );
}
