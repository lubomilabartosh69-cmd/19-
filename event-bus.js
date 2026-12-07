'use strict';

// Задание 5 (Экспертный уровень): EventBus + интеграция с модулями os и http.
// Запуск:        node event-bus.js              (демонстрация, затем HTTP-сервер на :3000)
//                node event-bus.js --no-server  (только демонстрация)
//                node event-bus.js --port 4000
// Проверка:      curl http://localhost:3000/metrics
const http = require('http');
const os = require('os');
const { EventBus, GROUP } = require('./EventBus');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const argValue = (name, def) => {
  const i = process.argv.indexOf(name);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const PORT = Number(argValue('--port', 3000));
const NO_SERVER = process.argv.includes('--no-server');

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

// ---------- os: события мониторинга системы ----------
function cpuSample() {
  let idle = 0;
  let total = 0;
  for (const cpu of os.cpus()) {
    for (const v of Object.values(cpu.times)) total += v;
    idle += cpu.times.idle;
  }
  return { idle, total };
}
let prevCpu = cpuSample();

function collectStats() {
  const cur = cpuSample();
  const totalDiff = cur.total - prevCpu.total;
  const cpuLoad = totalDiff > 0 ? ((totalDiff - (cur.idle - prevCpu.idle)) / totalDiff) * 100 : 0;
  prevCpu = cur;
  const total = os.totalmem();
  const free = os.freemem();
  return {
    cpuLoad: Number(cpuLoad.toFixed(1)),
    memUsedPercent: Number((((total - free) / total) * 100).toFixed(1)),
    memFreePercent: Number(((free / total) * 100).toFixed(1)),
    uptime: Math.floor(os.uptime()),
    hostname: os.hostname(),
    platform: os.platform(),
  };
}

async function main() {
  const bus = new EventBus();

  console.log(`=== EventBus (группа ${GROUP}) ===`);

  // ---------- Приоритеты ----------
  console.log('');
  console.log('--- Приоритеты ---');
  bus.on('prio', () => console.log('[priority 0]  Низкий приоритет')); // по умолчанию 0
  bus.on('prio', () => console.log('[priority 10] Высокий приоритет'), 10);
  bus.on('prio', () => console.log('[priority 5]  Средний приоритет'), 5);
  bus.on('prio', () => console.log('[priority 0]  Ещё один с приоритетом 0 (добавлен позже)'));
  bus.emit('prio');

  // ---------- Wildcard ----------
  console.log('');
  console.log('--- Wildcard ---');
  const wildcard = (event, ...args) => console.log(`[onAny] Событие "${event}" с аргументами: ${JSON.stringify(args)}`);
  bus.onAny(wildcard);
  bus.on('greet', (name) => console.log(`[greet] Привет, ${name}!`));
  bus.on('info', () => {});
  bus.emit('greet', 'Иван');
  bus.emit('info', GROUP);
  bus.offAny(wildcard);

  // ---------- Once-кэш ----------
  console.log('');
  console.log('--- Once-кэш ---');
  let tickNumber = 0;
  let onceCalls = 0;
  bus.on('tick', () => console.log(`[tick] Вызов ${++tickNumber}`));
  bus.once('tick', () => onceCalls++);
  bus.emit('tick');
  bus.emit('tick');
  bus.emit('tick');
  console.log(`once-слушатель вызван: ${onceCalls} раз`);
  console.log(`Слушателей tick осталось: ${bus.listenerCount('tick')} (once удалён автоматически)`);

  // ---------- Обработка ошибок ----------
  console.log('');
  console.log('--- Обработка ошибок ---');
  bus.on('test', (mode) => {
    if (mode === 'bad') throw new Error('сбой в синхронном слушателе');
  });
  bus.on('test2', async () => {
    await delay(5);
    throw new Error('сбой в async-слушателе');
  });
  bus.on('parse', (text) => {
    try {
      JSON.parse(text);
    } catch (e) {
      console.log(`[try/catch] Слушатель сам обработал ошибку: ${e.message}`);
    }
  });
  bus.emit('test', 'ok');
  bus.emit('test', 'bad'); // исключение превращается в событие error
  bus.emit('test2');
  bus.emit('parse', '{ не json');
  await delay(30); // ждём async-слушатель

  // ---------- Интеграция с os ----------
  console.log('');
  console.log('--- Интеграция с os ---');
  const state = { latest: null };
  bus.on('system:stats', (s) => {
    state.latest = { ...s, at: new Date().toISOString() };
  });
  bus.on('system:stats', (s) => {
    console.log(`[os] CPU: ${s.cpuLoad}% | RAM: ${s.memUsedPercent}% | хост: ${s.hostname} (${s.platform})`);
  });
  bus.on('system:stats', (s) => {
    if (s.memFreePercent < 10) bus.emit('system:alert', `мало свободной памяти: ${s.memFreePercent}%`);
  });
  bus.on('system:alert', (text) => console.log(`[os] ⚠ ${text}`));
  await delay(300);
  bus.emit('system:stats', collectStats());

  // ---------- Метрики ----------
  console.log('');
  console.log('--- Метрики ---');
  const m = bus.getMetrics();
  for (const [name, count] of Object.entries(m.events)) {
    const errors = m.errors[name];
    const suffix = errors ? ` (${errors} ${plural(errors, 'ошибка', 'ошибки', 'ошибок')})` : '';
    console.log(`${name}: ${count} ${plural(count, 'вызов', 'вызова', 'вызовов')}${suffix}`);
  }
  console.log(`Всего событий: ${m.total}`);

  // ---------- http ----------
  if (NO_SERVER) return;

  const server = http.createServer((req, res) => {
    bus.emit('request', { method: req.method, url: req.url }); // HTTP-сервер эмитит request при каждом запросе
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body, null, 2) + '\n');
    };
    if (req.method === 'GET' && req.url === '/metrics') return send(200, bus.getMetrics());
    if (req.method === 'GET' && req.url === '/system') return send(200, { group: GROUP, stats: state.latest });
    if (req.method === 'GET' && req.url === '/') return send(200, { group: GROUP, endpoints: ['/metrics', '/system'] });
    send(404, { error: 'Маршрут не найден', status: 404 });
  });

  bus.on('request', ({ method, url }) => console.log(`[http] ${method} ${url}`));

  // Периодические события мониторинга системы
  setInterval(() => bus.emit('system:stats', collectStats()), 5000).unref();

  server.on('error', (err) => bus.emit('error', err));
  server.listen(PORT, () => {
    console.log('');
    console.log(`HTTP-сервер запущен: http://localhost:${PORT}`);
    console.log(`Проверка:  curl http://localhost:${PORT}/metrics   |   curl http://localhost:${PORT}/system`);
    console.log('Ctrl+C для выхода.');
  });
}

main();
