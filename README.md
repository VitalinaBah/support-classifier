# Support Classifier — Класифікатор звернень служби підтримки

**Лабораторна робота №1 | Модуль 1 | Варіант 4**

Веб-застосунок для автоматичної класифікації текстових звернень користувачів за допомогою методів NLP: **TF-IDF + Multinomial Naive Bayes**.

---

## Опис

Система автоматично визначає тип звернення до служби підтримки:

| Категорія | Опис | Приклади |
|-----------|------|----------|
| **Технічне** | Проблеми з ПЗ/залізом | «Додаток вилітає», «Помилка 404» |
| **Фінансове** | Оплата, повернення, рахунки | «Поверніть кошти», «Двічі списали» |
| **Інформаційне** | Запити, інструкції, умови | «Як змінити пароль?», «Які тарифи?» |

---

## Реалізований функціонал

- **NLP класифікатор** — TF-IDF векторизація + Multinomial Naive Bayes (власна реалізація без ML-бібліотек)
- **Навчання моделі** — на 75 підготовлених прикладах з автоматичним поділом train/test (80/20)
- **Метрики якості** — Accuracy, Precision, Recall, F1-score, Confusion Matrix по кожній категорії
- **Графіки** — розподіл категорій (Pie Chart), динаміка класифікацій (Line Chart), метрики (Bar Chart)
- **Звіт** — повна аналітична звітність у вбудованому дашборді
- **Журналювання** — запис всіх дій та помилок у файли `logs/app.log` та `logs/error.log`
- **Збереження моделі** — модель зберігається в `models/classifier_model.json` і автоматично завантажується
- **Конфігурація** — налаштування в `backend/config.json` (версія, шляхи, кольори, мін. впевненість)
- **Валідація** — перевірка введення з зрозумілими повідомленнями про помилки
- **Управління даними** — перегляд, додавання та видалення навчальних прикладів

---

## Технології

| Шар | Технологія |
|-----|------------|
| Frontend | React 18 + Vite |
| Backend | Node.js + Express |
| Графіки | Recharts |
| HTTP | Axios |
| NLP | Власна реалізація TF-IDF + Naive Bayes |
| Конфіг | `config.json` |
| Логування | Custom file logger (app.log, error.log) |

---

## Запуск проекту

### Передумови
- Node.js 18+
- npm 9+

### 1. Запуск Backend

```bash
cd backend
npm install
npm run dev
```

Сервер запуститься на `http://localhost:3001`

### 2. Запуск Frontend

```bash
cd frontend
npm install
npm run dev
```

Застосунок відкриється на `http://localhost:5173`

### 3. Навчання моделі

1. Відкрийте `http://localhost:5173`
2. Перейдіть до розділу **«Навчання»**
3. Натисніть **«Навчити модель»** — модель автоматично навчиться на 75 прикладах
4. Перегляньте метрики якості (Accuracy, F1, Confusion Matrix)
5. Перейдіть до **«Класифікація»** і тестуйте!

---

## Структура проекту

```
support-classifier/
├── backend/
│   ├── src/
│   │   ├── index.js              # Точка входу Express сервера
│   │   ├── routes/
│   │   │   ├── classifyRoutes.js  # Маршрути класифікації
│   │   │   ├── trainRoutes.js     # Маршрути навчання
│   │   │   ├── reportRoutes.js    # Маршрути звітів
│   │   │   └── dataRoutes.js      # Маршрути даних та конфігурації
│   │   └── services/
│   │       ├── nlpService.js      # TF-IDF + Naive Bayes (власна реалізація)
│   │       ├── modelService.js    # Управління моделлю, збереження/завантаження
│   │       └── loggerService.js   # Логування в файли
│   ├── data/
│   │   └── trainingData.json      # 75 навчальних прикладів (3 категорії)
│   ├── logs/                      # Файли логів (app.log, error.log)
│   ├── models/                    # Збережена модель (classifier_model.json)
│   ├── config.json                # ⚙️ Конфігурація програми
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx                # Кореневий компонент
│   │   ├── App.css                # Глобальні стилі (CSS Variables, компоненти)
│   │   ├── api/api.js             # HTTP клієнт (Axios)
│   │   └── components/
│   │       ├── Sidebar.jsx        # Бокова навігація
│   │       ├── Dashboard.jsx      # Дашборд з метриками
│   │       ├── ClassifierPanel.jsx # Класифікація тексту
│   │       ├── TrainingPanel.jsx   # Навчання та управління даними
│   │       ├── ReportsPanel.jsx    # Графіки та звіти
│   │       └── SettingsPanel.jsx   # Налаштування
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## API Ендпоінти

| Метод | URL | Опис |
|-------|-----|------|
| POST | `/api/classify` | Класифікувати текст |
| POST | `/api/classify/batch` | Пакетна класифікація |
| GET | `/api/classify/history` | Історія класифікацій |
| GET | `/api/classify/stats` | Статистика |
| POST | `/api/train` | Навчити модель |
| GET | `/api/train/status` | Статус моделі |
| GET | `/api/train/features` | Топ ознаки по категоріям |
| GET | `/api/report` | Повний звіт |
| GET | `/api/report/logs` | Системні логи |
| GET | `/api/data` | Навчальні дані |
| POST | `/api/data/add` | Додати приклад |
| GET | `/api/data/config` | Конфігурація |
| PUT | `/api/data/config` | Оновити конфігурацію |

---

## Алгоритм NLP

### TF-IDF (Term Frequency — Inverse Document Frequency)
- **TF(t,d)** = кількість входжень терміну / загальна кількість термінів
- **IDF(t)** = log((N+1)/(df+1)) + 1 (зі згладжуванням)
- **TF-IDF(t,d)** = TF(t,d) × IDF(t)

### Multinomial Naive Bayes
- **P(class)** = кількість документів класу / загальна кількість
- **P(term|class)** = (вага терміну в класі + 1) / (всього ваги + розмір словника) — згладжування Лапласа
- **Predict** = argmax P(class) × Π P(term_i|class)
- Ймовірності нормалізуються через **Softmax**

---

---

## 📚 Модульний контроль №2 — Пакет супровідної документації

> Гілка: `module_2/task1`

Документи знаходяться у директорії `docs/`:

| Файл | Формат | Опис |
|------|--------|------|
| `docs/user_manual.docx` | .docx | Інструкція користувача зі скриншотами (11 розділів) |
| `docs/report.docx` | .docx | Звіт з лабораторної роботи |
| `docs/presentation.pptx` | .pptx | Презентація для замовника (8 слайдів) |
| `docs/diagrams/01_file_structure.svg` | .svg | Схема структури файлів проекту |
| `docs/diagrams/02_class_relations.svg` | .svg | Схема зв'язків між модулями |
| `docs/flowcharts/01_classification_algorithm.svg` | .svg | Блок-схема алгоритму класифікації (ДСТУ ISO 5807:2016) |
| `docs/flowcharts/02_training_algorithm.svg` | .svg | Блок-схема алгоритму навчання (ДСТУ ISO 5807:2016) |
| `docs/screenshots/` | .png | 6 скриншотів інтерфейсу |

---

## Автор

Студент: **VitalinaBah**
Дисципліна: Супровід програмного забезпечення
Лабораторна: Модуль 1–2, Завдання 1, Варіант 4
