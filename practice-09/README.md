# ПР9. Серверное приложение на Node.js и Express

- Автор: Амосова Екатерина
- Группа: ЭФБО-05-25
- Вариант: 1
- Node.js / npm: Node.js 24.x / npm 11.x

## Запуск

Из папки `practice-09`: `npm ci`, затем `npm start` (или `npm run dev`).
API: http://127.0.0.1:5505/api.
Порт можно изменить: `npm start -- 5510` или через переменную окружения `API_PORT`.
Проверки: `npm test` (90 тестов: unit + API). Остановка: `Ctrl+C`.

## Результат

Реализовано серверное API для задач на Express 5 (только чтение):
- `GET /api/health` — проверка доступности;
- `GET /api/categories` — список категорий с `meta.total`;
- `GET /api/tasks` — список задач с фильтрацией по `completed`, `priority`, `categoryId`, `q` и метаданными `meta.total`, `meta.filters`;
- `GET /api/tasks/:id` — получение задачи по `id` (400 при некорректном `id`, 404 при отсутствии);
- поддержка `HEAD` и `OPTIONS` (CORS);
- `405 METHOD_NOT_ALLOWED` с заголовком `Allow: GET, HEAD, OPTIONS` для мутирующих методов на известных путях;
- `404 ROUTE_NOT_FOUND` для неизвестных маршрутов;
- `500 INTERNAL_ERROR` без утечки служебных деталей.

Хранение данных: в памяти процесса (`store.js`). При перезапуске сервера набор возвращается к исходному из `data.js`. Мутации в ПР9 не предусмотрены (только чтение).

## Архитектура

- `src/server.js` — чтение порта, запуск `createApp().listen(...)`;
- `src/app.js` — Express-приложение, CORS, `OPTIONS`, подключение роутера, 404 и `errorHandler`;
- `src/routes.js` — маршруты `health`, `categories`, `tasks`, `tasks/:id`, `405` для известных путей;
- `src/validation.js` — `parsePositiveId`, `parseFilters` (строгие правила query-параметров);
- `src/task-service.js` — чистые функции `selectTasks` (AND-фильтрация без мутации) и `findTask`;
- `src/store.js` — копии данных и методы `listTasks`, `getTask`, `listCategories`;
- `src/errors.js` — `ApiError`, `notImplemented`, `errorHandler`.

## Обработка ошибок и валидация

- Неизвестные и повторяющиеся query-параметры → `400 INVALID_QUERY`;
- `completed` только `true`/`false`, `priority` только `low`/`medium`/`high`, `categoryId` — положительное целое без ведущих нулей, `q` после `trim()` ≤ 100 символов;
- `id` в пути — строго положительное целое (`/^[1-9]\d*$/`), иначе `400 INVALID_ID`; отсутствующая задача → `404 TASK_NOT_FOUND` с `details.id`;
- некорректное URL-кодирование → `400 INVALID_ID`;
- неизвестный маршрут → `404 ROUTE_NOT_FOUND`;
- непредвиденное исключение → `500 INTERNAL_ERROR` без stack trace и служебного текста.

## Индивидуальный вариант

Вариант 1: фильтр `completed=false`.

| Действие | Метод и путь | Статус | Фактический результат |
|---|---|---|---|
| Проверка доступности | `GET /api/health` | 200 | `{"data":{"status":"ok"}}` |
| Список категорий | `GET /api/categories` | 200 | 3 категории, `meta.total: 3` |
| Все задачи | `GET /api/tasks` | 200 | 12 задач, `meta.total: 12` |
| Невыполненные | `GET /api/tasks?completed=false` | 200 | 7 задач, `meta.total: 7` |
| Выполненные | `GET /api/tasks?completed=true` | 200 | 5 задач |
| Задача по id=4 | `GET /api/tasks/4` | 200 | Объект задачи |
| Отсутствующая id=2 | `GET /api/tasks/2` | 404 | `TASK_NOT_FOUND`, `details.id: 2` |
| Некорректный id=0 | `GET /api/tasks/0` | 400 | `INVALID_ID` |
| Неизвестный query | `GET /api/tasks?sort=id` | 400 | `INVALID_QUERY` |
| POST на /tasks | `POST /api/tasks` | 405 | `METHOD_NOT_ALLOWED`, `Allow: GET, HEAD, OPTIONS` |

## Проверки

Фактический итог `npm test`:
tests 90
pass 90
fail 0
duration_ms ~573


Ручные проверки (раздел 9 методички):
- `/api/health` → 200, `{"data":{"status":"ok"}}`;
- `/api/tasks?completed=false` → 200, 7 невыполненных задач;
- `/api/tasks/2` → 404 `TASK_NOT_FOUND`;
- `/api/tasks/0` → 400 `INVALID_ID`;
- `POST /api/tasks` → 405 с `Allow`.

## Контрольные вопросы

1. **Почему Express, а не чистый `http`?** Express даёт роутинг, middleware и удобную обработку ошибок, сохраняя совместимость с `http`.
2. **Зачем строгая валидация query?** Чтобы избежать неоднозначных запросов (повторы, неизвестные параметры, неверные типы) и явно возвращать `400 INVALID_QUERY`.
3. **Почему `findTask` ищет по `id`, а не по индексу?** Идентификаторы разреженные (1, 4, 7, ...), индекс массива не совпадает с `id`.
4. **Зачем `Allow` в ответе 405?** По HTTP-спецификации при `405` нужно указать допустимые методы для ресурса.
5. **Как обрабатываются неожиданные ошибки?** `errorHandler` возвращает `500 INTERNAL_ERROR` без stack trace и служебного текста.

## Вывод

Освоена разработка REST-подобного API на Express 5: роутинг, валидация query и path-параметров, единая обработка ошибок (`ApiError`, `errorHandler`), CORS и `OPTIONS`/`HEAD`, а также чистая фильтрация без мутации исходных данных. Все 90 автотестов проходят. При подключении мутаций (POST/PUT/PATCH/DELETE) потребуется расширить `store.js` и `routes.js`, а также описать валидацию тела запроса.