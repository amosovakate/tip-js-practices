import { ApiError } from './errors.js';

// raw: строка; результат: безопасное положительное целое либо null.
export function parsePositiveId(raw) {
  if (typeof raw !== 'string') return null;
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

// URLSearchParams -> { completed: boolean|null, priority: string|null,
// categoryId: number|null, q: string }.
// Ошибка: ApiError(400, 'INVALID_QUERY', ...).
// Неизвестные и повторяющиеся параметры запрещены.
export function parseFilters(searchParams) {
  const allowed = new Set(['completed', 'priority', 'categoryId', 'q']);
  const seen = new Set();

  for (const key of searchParams.keys()) {
    if (!allowed.has(key)) {
      throw new ApiError(400, 'INVALID_QUERY', `Неизвестный параметр запроса: ${key}`);
    }
    if (seen.has(key)) {
      throw new ApiError(400, 'INVALID_QUERY', `Повторяющийся параметр запроса: ${key}`);
    }
    seen.add(key);
  }

  let completed = null;
  const rawCompleted = searchParams.get('completed');
  if (rawCompleted !== null) {
    if (rawCompleted === 'true') completed = true;
    else if (rawCompleted === 'false') completed = false;
    else throw new ApiError(400, 'INVALID_QUERY', 'Параметр completed должен быть true или false.');
  }

  let priority = null;
  const rawPriority = searchParams.get('priority');
  if (rawPriority !== null) {
    if (!['low', 'medium', 'high'].includes(rawPriority)) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр priority должен быть low, medium или high.');
    }
    priority = rawPriority;
  }

  let categoryId = null;
  const rawCategoryId = searchParams.get('categoryId');
  if (rawCategoryId !== null) {
    if (!/^[1-9]\d*$/.test(rawCategoryId)) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр categoryId должен быть положительным целым числом.');
    }
    const num = Number(rawCategoryId);
    if (!Number.isSafeInteger(num)) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр categoryId вне допустимого диапазона.');
    }
    categoryId = num;
  }

  let q = '';
  const rawQ = searchParams.get('q');
  if (rawQ !== null) {
    q = rawQ.trim();
    if (q.length > 100) {
      throw new ApiError(400, 'INVALID_QUERY', 'Параметр q не должен превышать 100 символов после trim.');
    }
  }

  return { completed, priority, categoryId, q };
}