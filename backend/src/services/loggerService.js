const fs = require('fs');
const path = require('path');
const config = require('../../config.json');

const logsDir = path.resolve(__dirname, '../../', config.paths.logs);

if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const LOG_FILE = path.join(logsDir, 'app.log');
const ERROR_FILE = path.join(logsDir, 'error.log');

function formatDate() {
  return new Date().toISOString();
}

function formatMessage(level, message, meta = null) {
  const base = `[${formatDate()}] [${level.toUpperCase()}] ${message}`;
  if (meta) {
    try {
      return base + ' | ' + JSON.stringify(meta);
    } catch {
      return base + ' | [unserializable meta]';
    }
  }
  return base;
}

function writeToFile(filePath, line) {
  try {
    fs.appendFileSync(filePath, line + '\n', 'utf8');
  } catch (err) {
    console.error('Logger write error:', err.message);
  }
}

const logger = {
  info(message, meta = null) {
    const line = formatMessage('info', message, meta);
    console.log(line);
    writeToFile(LOG_FILE, line);
  },

  warn(message, meta = null) {
    const line = formatMessage('warn', message, meta);
    console.warn(line);
    writeToFile(LOG_FILE, line);
  },

  error(message, meta = null) {
    const line = formatMessage('error', message, meta);
    console.error(line);
    writeToFile(LOG_FILE, line);
    writeToFile(ERROR_FILE, line);
  },

  debug(message, meta = null) {
    if (process.env.NODE_ENV === 'development') {
      const line = formatMessage('debug', message, meta);
      console.log(line);
      writeToFile(LOG_FILE, line);
    }
  },

  getLogs(lines = 100) {
    try {
      if (!fs.existsSync(LOG_FILE)) return [];
      const content = fs.readFileSync(LOG_FILE, 'utf8');
      const allLines = content.trim().split('\n').filter(Boolean);
      return allLines.slice(-lines);
    } catch (err) {
      return [`Error reading logs: ${err.message}`];
    }
  },

  getErrors(lines = 50) {
    try {
      if (!fs.existsSync(ERROR_FILE)) return [];
      const content = fs.readFileSync(ERROR_FILE, 'utf8');
      const allLines = content.trim().split('\n').filter(Boolean);
      return allLines.slice(-lines);
    } catch (err) {
      return [];
    }
  },

  clearLogs() {
    try {
      fs.writeFileSync(LOG_FILE, '', 'utf8');
      fs.writeFileSync(ERROR_FILE, '', 'utf8');
      return true;
    } catch {
      return false;
    }
  }
};

module.exports = logger;
