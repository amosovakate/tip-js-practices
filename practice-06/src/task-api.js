import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Проверяет фильтры до запроса и возвращает новый объект query.
function normalizeFilters(filters = {}) {
  if (!isPlainObject(filters)) {
    throw new TypeError("filters должен быть объектом.");
  }
  for (const name of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(name)) throw new TypeError(`Неизвестный фильтр: ${name}.`);
  }

  const query = {};
  const { completed, priority, categoryId, q } = filters;
  if (completed !== undefined) {
    if (typeof completed !== "boolean") throw new TypeError("completed должен быть логическим значением.");
    query.completed = completed;
  }
  if (priority !== undefined) {
    if (!ALLOWED_PRIORITIES.has(priority)) throw new TypeError("priority должен быть low, medium или high.");
    query.priority = priority;
  }
  if (categoryId !== undefined) {
    if (!isPositiveSafeInteger(categoryId)) {
      throw new TypeError("categoryId должен быть положительным целым числом.");
    }
    query.categoryId = categoryId;
  }
  if (q !== undefined) {
    if (typeof q !== "string") throw new TypeError("q должен быть строкой.");
    const trimmed = q.trim();
    if (trimmed.length > 100) throw new TypeError("q не должен быть длиннее 100 символов.");
    if (trimmed !== "") query.q = trimmed;
  }
  return query;
}

function checkId(id) {
  if (!isPositiveSafeInteger(id)) throw new TypeError("id должен быть положительным целым числом.");
  return id;
}

function checkBody(value, name) {
  if (!isPlainObject(value)) throw new TypeError(`${name} должен быть объектом.`);
  return value;
}

function assertUniqueIds(items, label) {
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    throw invalidResponse(`В списке ${label} есть повторяющиеся id.`);
  }
}

function readTaskList(payload) {
  if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
    throw invalidResponse("Ответ /tasks должен содержать массив data.");
  }
  if (!payload.data.every(isTask)) throw invalidResponse("Задача в ответе не соответствует схеме.");
  assertUniqueIds(payload.data, "задач");
  const { meta } = payload;
  if (!isPlainObject(meta) || meta.total !== payload.data.length) {
    throw invalidResponse("meta.total не совпадает с количеством задач.");
  }
  return { tasks: payload.data, meta };
}

function readCategoryList(payload) {
  if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
    throw invalidResponse("Ответ /categories должен содержать массив data.");
  }
  if (!payload.data.every(isCategory)) throw invalidResponse("Категория в ответе не соответствует схеме.");
  assertUniqueIds(payload.data, "категорий");
  if (payload.meta !== undefined
    && (!isPlainObject(payload.meta) || payload.meta.total !== payload.data.length)) {
    throw invalidResponse("meta.total не совпадает с количеством категорий.");
  }
  return payload.data;
}

// Одиночная задача из ответа { data: task }; expectedId сверяется, если передан.
function readTask(payload, expectedId) {
  if (!isPlainObject(payload) || !isTask(payload.data)) {
    throw invalidResponse("Задача в ответе не соответствует схеме.");
  }
  if (expectedId !== undefined && payload.data.id !== expectedId) {
    throw invalidResponse(`Ожидалась задача ${expectedId}, получена ${payload.data.id}.`);
  }
  return payload.data;
}

// Методы результата:
// getTasks, getTaskById, getCategories, loadInitialData, createTask, updateTask,
// setTaskCompleted, deleteTask и resetDemoData.
// Последний аргумент каждого метода данных — { signal }.
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("createTaskApi ожидает клиент с методом requestJson.");
  }

  async function fetchTasks(query, signal) {
    return readTaskList(await client.requestJson("/tasks", { query, signal }));
  }

  async function getTasks(filters = {}, { signal } = {}) {
    return fetchTasks(normalizeFilters(filters), signal);
  }

  async function getTaskById(id, { signal } = {}) {
    checkId(id);
    return readTask(await client.requestJson(`/tasks/${id}`, { signal }), id);
  }

  async function getCategories({ signal } = {}) {
    return readCategoryList(await client.requestJson("/categories", { signal }));
  }

  async function loadInitialData(filters = {}, { signal } = {}) {
    const query = normalizeFilters(filters);
    // Оба запроса стартуют сразу, Promise.all ждёт оба.
    const [taskResult, categories] = await Promise.all([
      fetchTasks(query, signal),
      getCategories({ signal }),
    ]);
    return { tasks: taskResult.tasks, categories, meta: taskResult.meta };
  }

  // Содержимое черновика проверяет форма и сервер: ошибка валидации
  // сервера (400 VALIDATION_ERROR) должна дойти до вызывающего кода.
  async function createTask(draft, { signal } = {}) {
    checkBody(draft, "draft");
    return readTask(await client.requestJson("/tasks", { method: "POST", body: draft, signal }));
  }

  async function updateTask(id, changes, { signal } = {}) {
    checkId(id);
    checkBody(changes, "changes");
    return readTask(
      await client.requestJson(`/tasks/${id}`, { method: "PATCH", body: changes, signal }),
      id,
    );
  }

  async function setTaskCompleted(id, completed, { signal } = {}) {
    if (typeof completed !== "boolean") throw new TypeError("completed должен быть логическим значением.");
    return updateTask(id, { completed }, { signal });
  }

  async function deleteTask(id, { signal } = {}) {
    checkId(id);
    const payload = await client.requestJson(`/tasks/${id}`, { method: "DELETE", signal });
    if (payload !== null) throw invalidResponse("После удаления ожидался ответ 204 без тела.");
    return null;
  }

  async function resetDemoData({ signal } = {}) {
    const payload = await client.requestJson("/debug/reset", { method: "POST", signal });
    const data = payload?.data;
    if (!isPlainObject(data) || data.reset !== true || !Number.isSafeInteger(data.total)) {
      throw invalidResponse("Сервер не подтвердил восстановление данных.");
    }
    return data;
  }

  return Object.freeze({
    getTasks, getTaskById, getCategories, loadInitialData,
    createTask, updateTask, setTaskCompleted, deleteTask, resetDemoData,
  });
}
