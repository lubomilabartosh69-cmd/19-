'use strict';

// Задание 5: класс EventBus extends EventEmitter —
// приоритеты, wildcard (onAny), once-кэш, метрики, обработка ошибок.
const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';

class EventBus extends EventEmitter {
  /**
   * @param {object} [options]
   * @param {string}  [options.group]    номер группы для логов
   * @param {boolean} [options.errorLog] регистрировать встроенный error-слушатель (приоритет 1000)
   */
  constructor({ group = GROUP, errorLog = true } = {}) {
    super();
    this.group = group;
    this._handlers = new Map(); // событие -> [{ listener, original, priority, once, seq }]
    this._any = []; // wildcard-слушатели
    this._seq = 0; // порядковый номер добавления (для одинаковых приоритетов)
    this._metrics = { counts: new Map(), errors: new Map(), lastCall: new Map(), total: 0 };

    // Слушатель error с высоким приоритетом: все ошибки логируются с указанием группы
    if (errorLog) {
      this.on(
        'error',
        (err, ctx) => {
          const where = ctx && ctx.event ? ` в слушателе "${ctx.event}"` : '';
          console.error(`[ERROR] [${this.group}] Ошибка${where}: ${err && err.message ? err.message : err}`);
        },
        1000
      );
    }
  }

  // ---------- Подписка ----------

  _add(event, listener, priority, once) {
    if (typeof listener !== 'function') throw new TypeError('listener должен быть функцией');
    const list = this._handlers.get(event) || [];
    list.push({ listener, original: listener, priority: Number(priority) || 0, once, seq: this._seq++ });
    // Выше приоритет — раньше вызов; при равных приоритетах — в порядке добавления
    list.sort((a, b) => b.priority - a.priority || a.seq - b.seq);
    this._handlers.set(event, list);
    return this;
  }

  /** Подписка с приоритетом (по умолчанию 0): чем выше, тем раньше вызовется */
  on(event, listener, priority = 0) {
    return this._add(event, listener, priority, false);
  }

  addListener(event, listener, priority = 0) {
    return this.on(event, listener, priority);
  }

  /** Одноразовая подписка (once-кэш): автоматически удаляется после первого вызова */
  once(event, listener, priority = 0) {
    return this._add(event, listener, priority, true);
  }

  /** Wildcard: слушатель получает имя события и аргументы при ЛЮБОМ событии */
  onAny(listener) {
    if (typeof listener !== 'function') throw new TypeError('listener должен быть функцией');
    this._any.push(listener);
    return this;
  }

  offAny(listener) {
    const i = this._any.indexOf(listener);
    if (i !== -1) this._any.splice(i, 1);
    return this;
  }

  /** Отписка */
  off(event, listener) {
    const list = this._handlers.get(event);
    if (!list) return this;
    const i = list.findIndex((h) => h.original === listener);
    if (i !== -1) list.splice(i, 1);
    if (list.length === 0) this._handlers.delete(event);
    return this;
  }

  removeListener(event, listener) {
    return this.off(event, listener);
  }

  removeAllListeners(event) {
    if (event === undefined) {
      this._handlers.clear();
      this._any = [];
    } else {
      this._handlers.delete(event);
    }
    return this;
  }

  listenerCount(event) {
    return (this._handlers.get(event) || []).length;
  }

  listeners(event) {
    return (this._handlers.get(event) || []).map((h) => h.original);
  }

  eventNames() {
    return [...this._handlers.keys()];
  }

  // ---------- Вызов ----------

  /** Вызов с учётом приоритетов. true — если были слушатели, false — если не было */
  emit(event, ...args) {
    if (event === 'error') {
      // Как у EventEmitter: error без слушателей — исключение
      if (this.listenerCount('error') === 0) {
        throw args[0] instanceof Error ? args[0] : new Error(`Необработанное событие error: ${args[0]}`);
      }
      return this._dispatch('error', args);
    }

    // Метрики: счётчик вызовов события, общее количество, время последнего вызова
    this._metrics.total++;
    this._metrics.counts.set(event, (this._metrics.counts.get(event) || 0) + 1);
    this._metrics.lastCall.set(event, new Date().toISOString());

    let called = false;
    for (const listener of this._any.slice()) {
      called = true;
      this._invoke(event, listener, [event, ...args]);
    }
    return this._dispatch(event, args) || called;
  }

  _dispatch(event, args) {
    const list = (this._handlers.get(event) || []).slice(); // копия: слушатели могут менять подписки
    for (const entry of list) {
      if (entry.once) this.off(event, entry.original); // удаляем ДО вызова — ровно один раз
      this._invoke(event, entry.listener, args);
    }
    return list.length > 0;
  }

  // Вызов слушателя с защитой: исключение (в т.ч. из async-слушателя) превращается в событие error
  _invoke(event, listener, args) {
    try {
      const result = listener.apply(this, args);
      if (result && typeof result.then === 'function') {
        result.then(undefined, (err) => this._failed(event, err));
      }
    } catch (err) {
      this._failed(event, err);
    }
  }

  _failed(event, err) {
    this._metrics.errors.set(event, (this._metrics.errors.get(event) || 0) + 1);
    const error = err instanceof Error ? err : new Error(String(err));
    if (event === 'error') {
      console.error(`[ERROR] [${this.group}] Ошибка в обработчике error: ${error.message}`);
      return;
    }
    if (this.listenerCount('error') === 0) {
      console.error(`[ERROR] [${this.group}] Ошибка в слушателе "${event}": ${error.message}`);
      return;
    }
    this._dispatch('error', [error, { event }]);
  }

  // ---------- Метрики ----------

  getMetrics() {
    const listeners = {};
    for (const [name, list] of this._handlers) if (name !== 'error' && list.length > 0) listeners[name] = list.length;
    return {
      group: this.group,
      events: Object.fromEntries(this._metrics.counts),
      total: this._metrics.total,
      lastCall: Object.fromEntries(this._metrics.lastCall),
      errors: Object.fromEntries(this._metrics.errors),
      listeners,
    };
  }
}

module.exports = { EventBus, GROUP };
