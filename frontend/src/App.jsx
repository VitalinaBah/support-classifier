import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import ClassifierPanel from './components/ClassifierPanel';
import TrainingPanel from './components/TrainingPanel';
import ReportsPanel from './components/ReportsPanel';
import SettingsPanel from './components/SettingsPanel';
import { getModelStatus } from './api/api';

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [modelTrained, setModelTrained] = useState(false);
  const [appConfig, setAppConfig] = useState(null);

  useEffect(() => {
    checkModelStatus();
  }, []);

  const checkModelStatus = async () => {
    try {
      const res = await getModelStatus();
      setModelTrained(res.data?.trained || false);
    } catch {
      setModelTrained(false);
    }
  };

  const pages = {
    dashboard: <Dashboard onNavigate={setActivePage} modelTrained={modelTrained} />,
    classify: <ClassifierPanel modelTrained={modelTrained} />,
    training: <TrainingPanel onTrained={() => setModelTrained(true)} />,
    reports: <ReportsPanel />,
    settings: <SettingsPanel appConfig={appConfig} setAppConfig={setAppConfig} />,
  };

  const pageTitles = {
    dashboard: { title: 'Дашборд', subtitle: 'Огляд системи' },
    classify: { title: 'Класифікація', subtitle: 'Визначення типу звернення' },
    training: { title: 'Навчання моделі', subtitle: 'TF-IDF + Naive Bayes' },
    reports: { title: 'Звіти та аналітика', subtitle: 'Графіки та статистика' },
    settings: { title: 'Налаштування', subtitle: 'Конфігурація програми' },
  };

  const current = pageTitles[activePage];

  return (
    <div className="app-layout">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <div className="main-area">
        <header className="top-header">
          <h1 className="header-title">{current.title}</h1>
          <span className="header-subtitle">— {current.subtitle}</span>
          <div className="header-spacer" />
          <div className={`header-badge ${modelTrained ? '' : 'not-trained'}`}>
            <span className={`status-dot ${modelTrained ? '' : 'inactive'}`} />
            {modelTrained ? 'Модель навчена' : 'Потрібне навчання'}
          </div>
        </header>
        <main className="page-content">
          {pages[activePage] || pages.dashboard}
        </main>
      </div>
    </div>
  );
}
