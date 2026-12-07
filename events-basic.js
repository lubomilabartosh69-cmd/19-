'use strict';

// Задание 1 (Базовый уровень): простой EventEmitter и подписка на события (паттерн "Наблюдатель").
// Запуск: node events-basic.js
const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';

// 1. Создаётся экземпляр EventEmitter
const emitter = new EventEmitter();

// 2. Регистрируются слушатели на несколько событий
emitter.on('greet', (name) => {
  console.log(`[greet] Привет, ${name}!`);
});

emitter.on('info', () => {
  console.log(`[info] Группа: ${GROUP}`);
});

emitter.on('bye', () => {
  console.log('[bye] До свидания!');
});

console.log(`=== Демонстрация EventEmitter (группа ${GROUP}) ===`);
console.log('');

// 3. События эмитятся по очереди
emitter.emit('greet', 'Иван');
emitter.emit('info');
emitter.emit('bye');
console.log('');

// 4. Возвращаемое значение emit(): true — слушатели были, false — не было
const unknownResult = emitter.emit('unknown');
console.log(`Событие "unknown" без слушателей: ${unknownResult}`);

const greetResult = emitter.emit('greet', 'Мария');
console.log(`Событие "greet" со слушателями: ${greetResult}`);
