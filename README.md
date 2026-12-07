# Лабораторная работа №19
Исследование методов работы модуля Events

**Студент:** Бартош Любомила, группа 477 (ББМО-01-23)

Нужен только Node.js 18+. Внешние пакеты **не нужны** (`npm install` не требуется).
Файлы должны лежать в одной папке (`event-bus.js` подключает `EventBus.js`).

| Файл | Задание |
|------|---------|
| `events-basic.js` | 1. EventEmitter, `on`, `emit`, возвращаемое значение `emit()` |
| `events-once.js` | 2. `on` / `once` / `addListener`, `listenerCount`, `listeners`, `removeListener`, `removeAllListeners`, порядок вызова |
| `events-class.js` | 3. `DatabaseConnection extends EventEmitter`, событие `error` |
| `events-advanced.js` | 4. `newListener`, `removeListener`, система плагинов, утечка памяти, async-слушатели |
| `EventBus.js` + `event-bus.js` | 5. `EventBus` (приоритеты, wildcard, once, метрики, ошибки) + интеграция с `os` и `http` |

## Запуск

```bash
node events-basic.js
node events-once.js
node events-class.js
node events-class.js --crash     # реальное падение: событие error без слушателя
node events-advanced.js
node event-bus.js                # демонстрация, затем HTTP-сервер на порту 3000
node event-bus.js --no-server    # только демонстрация
```

Задание 5, проверка метрик (в другом окне терминала, пока сервер запущен):

```bash
curl http://localhost:3000/metrics
curl http://localhost:3000/system
```
Если curl нет, откройте адреса в браузере. Остановка сервера: Ctrl+C.

## Скриншоты для отчёта

- **Задание 1:** запуск скрипта, вывод всех событий, значения `emit()` (`false` / `true`).
- **Задание 2:** сравнение `on` и `once`, `listenerCount`, `removeListener` и `removeAllListeners`, порядок вызова.
- **Задание 3:** класс `DatabaseConnection` (код), работа `connect`/`query`/`close`, обработка `error`, падение без слушателя (`node events-class.js --crash`).
- **Задание 4:** `newListener`, `removeListener`, система плагинов, демонстрация утечки (рост `listenerCount` и предупреждение `MaxListenersExceededWarning`), async-слушатели.
- **Задание 5:** структура проекта (список файлов), приоритеты, wildcard, once-кэш, обработка ошибок, метрики, `GET /metrics`, интеграция с `os` и `http` (блок «Интеграция с os» и строки `[http] GET ...`).

## Фиксация изменений (Git)

Через сайт GitHub:
1. Создайте репозиторий, **creating a new file** → `README.md` → Commit в `main`.
2. **Add file → Upload files**, загрузите все файлы лабораторной.
3. Внизу выберите **Create a new branch for this commit and start a pull request**, ветка `lab19`, **Propose changes**.
4. **Create pull request**. Ссылку на него и сдайте.

Через терминал:
```bash
git init
git checkout -b lab19
git add .
git commit -m "Лабораторная работа №19: модуль Events (задания 1-5)"
git remote add origin <URL_репозитория>
git push -u origin lab19
```
