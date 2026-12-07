'use strict';

// Задание 2 (Средний уровень): on, once, addListener и управление подписками.
// Запуск: node events-once.js
const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';

// ---------- 1-2. Сравнение on и once ----------
console.log('=== Сравнение on и once ===');

const ticker = new EventEmitter();
let tickNumber = 0;
let onCalls = 0;
let onceCalls = 0;

ticker.on('tick', () => {
  onCalls++;
  console.log(`[tick #${tickNumber}] on-слушатель`);
});

ticker.once('tick', () => {
  onceCalls++;
  console.log(`[tick #${tickNumber}] once-слушатель`);
});

for (let i = 1; i <= 3; i++) {
  tickNumber = i;
  ticker.emit('tick');
}

console.log('');
console.log(`on-слушатель вызван: ${onCalls} раза`);
console.log(`once-слушатель вызван: ${onceCalls} раз`);
console.log('');

// addListener — полный синоним on
const alias = new EventEmitter();
alias.addListener('ping', () => console.log('[ping] addListener работает так же, как on'));
alias.emit('ping');
console.log(`on === addListener: ${EventEmitter.prototype.on === EventEmitter.prototype.addListener}`);
console.log('');

// ---------- 3. Управление подписками ----------
console.log('=== Управление подписками ===');

const manager = new EventEmitter();
const listenerA = () => console.log('A');
const listenerB = () => console.log('B');
const listenerC = () => console.log('C');

manager.on('event', listenerA);
manager.on('event', listenerB);
manager.on('event', listenerC);

console.log(`Слушателей до удаления: ${manager.listenerCount('event')}`); // listenerCount(eventName)

const list = manager.listeners('event'); // listeners(eventName) — массив слушателей
console.log(`Массив listeners(): длина ${list.length}, первый элемент — функция: ${typeof list[0] === 'function'}`);
console.log(`Имена функций-слушателей: ${list.map((fn) => fn.name).join(', ')}`);

manager.removeListener('event', listenerB); // removeListener(eventName, listener) — удалить конкретного
console.log(`Слушателей после удаления одного: ${manager.listenerCount('event')}`);

manager.removeAllListeners('event'); // removeAllListeners(eventName) — удалить всех
console.log(`Слушателей после removeAllListeners: ${manager.listenerCount('event')}`);
console.log('');

// ---------- 4. Порядок вызова ----------
console.log('=== Порядок вызова ===');

const order = new EventEmitter();
order.on('run', () => console.log(`1. Первый слушатель (группа ${GROUP})`)); // слушатель с номером группы
order.on('run', () => console.log('2. Второй слушатель'));
order.on('run', () => console.log('3. Третий слушатель'));
order.emit('run'); // слушатели вызываются в порядке добавления
