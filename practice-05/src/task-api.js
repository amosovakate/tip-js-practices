import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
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

function isCategory(value) {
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
// Пустые значения (undefined и пустая строка q) в запрос не попадают.
function normalizeFilters(filters = {}) {
  if (!isPlainObject(filters)) {
    throw new TypeError("filters должен быть объектом.");
  }
  for (const name of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(name)) {
      throw new TypeError(`Неизвестный фильтр: ${name}.`);
    }
  }

  const query = {};
  const { completed, priority, categoryId, q } = filters;

  if (completed !== undefined) {
    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен быть логическим значением.");
    }
    query.completed = completed;
  }
  if (priority !== undefined) {
    if (!ALLOWED_PRIORITIES.has(priority)) {
      throw new TypeError("priority должен быть low, medium или high.");
    }
    query.priority = priority;
  }
  if (categoryId !== undefined) {
    if (!isPositiveSafeInteger(categoryId)) {
      throw new TypeError("categoryId должен быть положительным целым числом.");
    }
    query.categoryId = categoryId;
  }
  if (q !== undefined) {
    if (typeof q !== "string") {
      throw new TypeError("q должен быть строкой.");
    }
    const trimmed = q.trim();
    if (trimmed.length > 100) {
      throw new TypeError("q не должен быть длиннее 100 символов.");
    }
    if (trimmed !== "") query.q = trimmed;
  }
  return query;
}

// Проверяет, что все id в коллекции различны.
function assertUniqueIds(items, label) {
  const ids = new Set(items.map((item) => item.id));
  if (ids.size !== items.length) {
    throw invalidResponse(`В списке ${label} есть повторяющиеся id.`);
  }
}

function readTaskList(payload) {
  if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
    throw invalidResponse("Ответ /tasks должен содержать массив data.");
  }
  if (!payload.data.every(isTask)) {
    throw invalidResponse("Задача в ответе /tasks не соответствует схеме.");
  }
  assertUniqueIds(payload.data, "задач");
  const { meta } = payload;
  if (!isPlainObject(meta) || meta.total !== payload.data.length) {
    throw invalidResponse("meta.total не совпадает с количеством задач.");
  }
  if (!isPlainObject(meta.filters)) {
    throw invalidResponse("meta.filters должен быть объектом.");
  }
  return { tasks: payload.data, meta };
}

function readCategoryList(payload) {
  if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
    throw invalidResponse("Ответ /categories должен содержать массив data.");
  }
  if (!payload.data.every(isCategory)) {
    throw invalidResponse("Категория в ответе не соответствует схеме.");
  }
  assertUniqueIds(payload.data, "категорий");
  if (payload.meta !== undefined
    && (!isPlainObject(payload.meta) || payload.meta.total !== payload.data.length)) {
    throw invalidResponse("meta.total не совпадает с количеством категорий.");
  }
  return payload.data;
}

// client — объект, созданный createApiClient.
// Контракт результата:
// getTasks(filters) -> Promise<{ tasks, meta }>
// getTaskById(id) -> Promise<task>
// getCategories() -> Promise<category[]>
// loadInitialData(filters) -> Promise<{ tasks, categories, meta }>
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("createTaskApi ожидает клиент с методом requestJson.");
  }

  async function fetchTasks(query) {
    const payload = await client.requestJson("/tasks", { query });
    return readTaskList(payload);
  }

  async function getTasks(filters = {}) {
    // Проверка выполняется внутри async-функции, поэтому TypeError
    // превращается в отклонённый Promise, и запрос не отправляется.
    return fetchTasks(normalizeFilters(filters));
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id должен быть положительным целым числом.");
    }
    const payload = await client.requestJson(`/tasks/${id}`);
    if (!isPlainObject(payload) || !isTask(payload.data)) {
      throw invalidResponse("Задача в ответе не соответствует схеме.");
    }
    if (payload.data.id !== id) {
      throw invalidResponse(`Запрошена задача ${id}, получена ${payload.data.id}.`);
    }
    return payload.data;
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");
    return readCategoryList(payload);
  }

  async function loadInitialData(filters = {}) {
    const query = normalizeFilters(filters);
    // Оба запроса стартуют сразу; Promise.all ждёт оба и
    // отклоняется первой ошибкой любого из них.
    const [taskResult, categories] = await Promise.all([
      fetchTasks(query),
      getCategories(),
    ]);
    return { tasks: taskResult.tasks, categories, meta: taskResult.meta };
  }

  return Object.freeze({ getTasks, getTaskById, getCategories, loadInitialData });
}