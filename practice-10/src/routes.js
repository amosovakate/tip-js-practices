import { Router } from 'express';
import { ApiError } from './errors.js';
import { parsePositiveId, parseFilters } from './validation.js';
import { validateTaskInput } from './task-validation.js';

export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  const getCategoryIds = () => {
    const list = store.listCategories?.() ?? [];
    return new Set(list.map(c => c.id));
  };

  const checkJsonBody = (req) => {
    const ct = req.headers['content-type'] || '';
    if (!/^application\/json(?:\s*;|$)/i.test(ct)) {
      throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Ожидается Content-Type: application/json.');
    }
    const raw = typeof req.rawBody === 'string' ? req.rawBody : '';
    if (raw.trim() === '') {
      throw new ApiError(400, 'INVALID_JSON', 'Пустое тело запроса.');
    }
    if (raw.includes('"__proto__"')) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Некорректные данные задачи.', {
        ['__proto__']: 'Поле __proto__ запрещено.',
      });
    }
  };

  router.get('/health', (req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    res.json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(url.searchParams);
    const data = store.listTasks(filters);
    res.json({ data, meta: { total: data.length, filters } });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор задачи.');
    const task = store.getTask(id);
    if (!task) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.json({ data: task });
  });

  router.post('/tasks', (req, res) => {
    checkJsonBody(req);
    const value = validateTaskInput(req.body, {
      categoryIds: getCategoryIds(),
      partial: false,
    });
    const task = store.createTask(value);
    res.status(201);
    res.set('Location', `/api/tasks/${task.id}`);
    res.set('Access-Control-Expose-Headers', 'Location');
    res.json({ data: task });
  });

  router.patch('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор задачи.');
    const existing = store.getTask(id);
    if (!existing) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });

    checkJsonBody(req);
    const changes = validateTaskInput(req.body, {
      categoryIds: getCategoryIds(),
      partial: true,
    });
    const updated = store.updateTask(id, changes);
    if (!updated) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.json({ data: updated });
  });

  router.delete('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Некорректный идентификатор задачи.');
    const removed = store.deleteTask(id);
    if (!removed) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.status(204).end();
  });

  router.post('/debug/reset', (req, res) => {
    const result = store.reset();
    res.json({ data: result });
  });

  const knownAllow = new Map([
    ['/health', 'GET, HEAD, OPTIONS'],
    ['/categories', 'GET, HEAD, OPTIONS'],
    ['/tasks', 'GET, HEAD, POST, OPTIONS'],
    ['/tasks/:id', 'GET, HEAD, PATCH, DELETE, OPTIONS'],
  ]);

  for (const [path, allow] of knownAllow) {
    router.all(path, (req, res) => {
      res.set('Allow', allow);
      throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.');
    });
  }

  return router;
}