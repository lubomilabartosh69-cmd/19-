'use strict';

// Задание 4 (Сложный уровень): newListener, removeListener, метапрограммирование.
// Запуск: node events-advanced.js
const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';
const PREFIX = `[${GROUP}]`;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- 3. Система плагинов ----------
class PluginManager extends EventEmitter {
  constructor() {
    super();
    this.plugins = new Map(); // имя плагина -> { plugin, handlers }

    // Событие newListener срабатывает ПЕРЕД добавлением любого слушателя.
    // Аргументы: имя события и функция-слушатель. Используется для логирования и систем плагинов.
    this.on('newListener', (eventName) => {
      console.log(`[newListener] Добавлен слушатель "${String(eventName)}"`);
    });

    // Событие removeListener срабатывает ПОСЛЕ удаления слушателя. Используется для очистки ресурсов.
    this.on('removeListener', (eventName) => {
      console.log(`[removeListener] Удалён слушатель "${String(eventName)}"`);
    });

    this.on('plugin:registered', (plugin) => console.log(`[PLUGIN] Зарегистрирован: ${plugin.name}`));
    this.on('plugin:removed', (plugin) => console.log(`[PLUGIN] Удалён: ${plugin.name}`));
  }

  register(plugin) {
    if (this.plugins.has(plugin.name)) throw new Error(`Плагин "${plugin.name}" уже зарегистрирован`);
    this.plugins.set(plugin.name, plugin);
    console.log('');
    this.emit('plugin:registered', plugin);
    // Каждый обработчик плагина становится слушателем — newListener логирует подписку
    for (const [eventName, handler] of Object.entries(plugin.handlers)) this.on(eventName, handler);
  }

  unregister(name) {
    const plugin = this.plugins.get(name);
    if (!plugin) throw new Error(`Плагин "${name}" не найден`);
    console.log('');
    for (const [eventName, handler] of Object.entries(plugin.handlers)) this.removeListener(eventName, handler);
    this.plugins.delete(name);
    this.emit('plugin:removed', plugin);
  }
}

console.log('=== Система плагинов ===');
const manager = new PluginManager();

const loggerPlugin = { name: 'LoggerPlugin', handlers: { log: (msg) => console.log(`  [Logger] ${msg}`) } };
const alertPlugin = { name: 'AlertPlugin', handlers: { alert: (msg) => console.log(`  [Alert] !!! ${msg}`) } };

manager.register(loggerPlugin);
manager.register(alertPlugin);
manager.emit('log', 'плагин логирования работает');
manager.emit('alert', 'плагин оповещений работает');
manager.unregister('LoggerPlugin');
console.log(`После удаления: слушателей "log" = ${manager.listenerCount('log')}, "alert" = ${manager.listenerCount('alert')}`);

// ---------- 4. Демонстрация утечки памяти ----------
async function leakDemo() {
  console.log('');
  console.log('=== Демонстрация утечки ===');

  const emitter = new EventEmitter();
  let added = 0;
  // Метапрограммирование: считаем подписки через newListener
  emitter.on('newListener', () => added++);

  const baseline = [];
  for (let i = 0; i < 10; i++) {
    const fn = () => {};
    baseline.push(fn);
    emitter.on('data', fn);
  }
  console.log(`Слушателей до: ${emitter.listenerCount('data')}`);

  // Создаём множество слушателей без удаления — утечка.
  // Node.js предупредит (MaxListenersExceededWarning) после 10 слушателей на одно событие.
  const leaked = [];
  for (let i = 0; i < 1000; i++) {
    const fn = () => {};
    leaked.push(fn);
    emitter.on('data', fn);
  }
  console.log(`Слушателей после добавления 1000: ${emitter.listenerCount('data')} (рост на ${emitter.listenerCount('data') - baseline.length})`);
  console.log(`Перехвачено через newListener подписок: ${added}`);
  await delay(20); // даём вывести предупреждение Node.js (stderr)

  // Решение: removeListener удаляет конкретные слушатели
  for (const fn of leaked) emitter.removeListener('data', fn);
  console.log(`Слушателей после removeListener для 1000 добавленных: ${emitter.listenerCount('data')}`);

  emitter.removeAllListeners('data');
  console.log(`Слушателей после removeAllListeners: ${emitter.listenerCount('data')}`);
}

// ---------- 5. Асинхронные слушатели ----------
async function asyncDemo() {
  console.log('');
  console.log('=== Асинхронные слушатели ===');

  const emitter = new EventEmitter({ captureRejections: true });
  // С captureRejections ошибка async-слушателя не теряется, а уходит в событие error
  emitter.on('error', (err) => console.log(`${PREFIX} error (из async-слушателя): ${err.message}`));

  // Слушатель — async-функция: emit НЕ ждёт её выполнения
  emitter.on('work', async () => {
    await delay(100);
    console.log(`${PREFIX} async-слушатель завершён через 100ms`);
  });

  // setImmediate — отложенное выполнение: код выполнится после текущей фазы цикла событий
  emitter.on('work', () => {
    setImmediate(() => console.log(`${PREFIX} setImmediate-слушатель выполнился (отложено)`));
    console.log(`${PREFIX} синхронная часть слушателя выполнена сразу`);
  });

  emitter.on('fail', async () => {
    await delay(10);
    throw new Error('ошибка в async-слушателе');
  });

  emitter.emit('work');
  console.log(`${PREFIX} emit вызван (не ждёт async-слушатель)`);

  emitter.emit('fail');
  await delay(150);
}

(async () => {
  await leakDemo();
  await asyncDemo();
})();
