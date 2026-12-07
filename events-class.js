'use strict';

// Задание 3 (Продвинутый уровень): наследование от EventEmitter — класс DatabaseConnection.
// Запуск:                node events-class.js
// Реальное падение:      node events-class.js --crash   (событие error без слушателя)
const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Имитация результатов запросов
function runFakeQuery(sql) {
  const text = sql.trim().toUpperCase();
  if (text.startsWith('SELECT')) return { type: 'select', rows: 50 };
  if (text.startsWith('INSERT')) return { type: 'insert', affected: 1 };
  if (text.startsWith('UPDATE')) return { type: 'update', affected: 3 };
  if (text.startsWith('DELETE')) return { type: 'delete', affected: 2 };
  throw new Error(`Неподдерживаемый запрос: ${sql}`);
}

class DatabaseConnection extends EventEmitter {
  constructor(name = 'students_db') {
    super();
    this.name = name;
    this.group = GROUP;
    this.connected = false;
  }

  // Эмитит connecting, затем connect при успехе
  async connect() {
    this.emit('connecting', this.name);
    await delay(50);
    this.connected = true;
    this.emit('connect', { name: this.name, group: this.group });
    return this;
  }

  // Эмитит query с SQL-запросом и результатом
  async query(sql) {
    if (!this.connected) {
      this.error(new Error('Нет соединения с БД'));
      return null;
    }
    await delay(30);
    try {
      const result = runFakeQuery(sql);
      this.emit('query', sql, result);
      return result;
    } catch (err) {
      this.error(err);
      return null;
    }
  }

  // Эмитит closing, затем close
  async close() {
    this.emit('closing');
    await delay(20);
    this.connected = false;
    this.emit('close');
  }

  // Метод error() эмитит событие error
  error(err) {
    this.emit('error', err);
  }
}

function describeResult(result) {
  if (result.type === 'select') return `${result.rows} записей`;
  if (result.type === 'insert') return `${result.affected} запись добавлена`;
  return `${result.affected} записи затронуто`;
}

async function main() {
  console.log(`=== DatabaseConnection (группа ${GROUP}) ===`);

  const db = new DatabaseConnection();

  // Подписка на все события, логирование каждого
  db.on('connecting', () => console.log('[EVENT] Подключение к БД...'));
  db.on('connect', () => console.log('[EVENT] Соединение установлено'));
  db.on('query', (sql, result) => {
    console.log(`[EVENT] Выполнение запроса: ${sql}`);
    console.log(`[EVENT] Результат: ${describeResult(result)}`);
  });
  db.on('closing', () => console.log('[EVENT] Закрытие соединения'));
  db.on('close', () => console.log('[EVENT] Соединение закрыто'));
  // Паттерн "Ошибка как событие": у error особый статус
  db.on('error', (err) => console.log(`[EVENT] Ошибка: ${err.message}`));

  // Последовательность операций
  await db.connect();
  await db.query('SELECT * FROM students');
  await db.query("INSERT INTO students (name) VALUES ('Иван')");
  await db.close();

  // Демонстрация ошибки с обработчиком
  console.log('');
  console.log('=== Демонстрация ошибки ===');
  db.error(new Error(`Connection timeout (группа ${GROUP})`));

  // Ошибка без слушателя error
  console.log('');
  const bare = new DatabaseConnection('no_error_handler_db'); // слушателя error нет
  if (process.argv.includes('--crash')) {
    console.log('Запуск без слушателя error: сейчас процесс упадёт с исключением...');
    bare.error(new Error(`Connection timeout (группа ${GROUP})`)); // непойманное исключение
  } else {
    try {
      bare.error(new Error(`Connection timeout (группа ${GROUP})`));
    } catch (e) {
      console.log(`(без слушателя error — процесс упал бы с исключением: "${e.message}")`);
    }
    console.log('Чтобы увидеть реальное падение: node events-class.js --crash');
  }
}

main();
