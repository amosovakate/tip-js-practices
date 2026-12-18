import { ApiError } from './errors.js';

const PRIORITIES = new Set(['low', 'medium', 'high']);
const ALLOWED_KEYS = new Set(['title', 'priority', 'categoryId', 'completed']);

export function validateTaskInput(input, { categoryIds, partial = false } = {}) {
  if (
    input === null ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Тело запроса должно быть объектом.', {
      body: 'Ожидается JSON-объект.',
    });
  }

  const errors = {};
  const keys = Object.keys(input);

  for (const key of keys) {
    if (!ALLOWED_KEYS.has(key)) {
      errors[key] = 'Поле не разрешено.';
    }
  }

  const result = {};

  if ('title' in input) {
    if (typeof input.title !== 'string') {
      errors.title = 'Название должно быть строкой.';
    } else {
      const trimmed = input.title.trim();
      if (trimmed.length === 0) errors.title = 'Название не должно быть пустым.';
      else if (trimmed.length > 100) errors.title = 'Название не должно превышать 100 символов.';
      else result.title = trimmed;
    }
  } else if (!partial) {
    errors.title = 'Поле title обязательно.';
  }

  if ('priority' in input) {
    if (!PRIORITIES.has(input.priority)) {
      errors.priority = 'Приоритет должен быть low, medium или high.';
    } else {
      result.priority = input.priority;
    }
  } else if (!partial) {
    errors.priority = 'Поле priority обязательно.';
  }

  if ('categoryId' in input) {
    if (!Number.isSafeInteger(input.categoryId) || input.categoryId <= 0) {
      errors.categoryId = 'categoryId должен быть положительным целым числом.';
    } else if (categoryIds && !categoryIds.has(input.categoryId)) {
      errors.categoryId = 'Категория не найдена.';
    } else {
      result.categoryId = input.categoryId;
    }
  } else if (!partial) {
    errors.categoryId = 'Поле categoryId обязательно.';
  }

  if ('completed' in input) {
    if (typeof input.completed !== 'boolean') {
      errors.completed = 'completed должен быть boolean.';
    } else if (!partial) {
      errors.completed = 'Поле completed запрещено при создании.';
    } else {
      result.completed = input.completed;
    }
  }

  if (partial && keys.length === 0) {
    errors.body = 'Нужно передать хотя бы одно поле.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Некорректные данные задачи.', errors);
  }

  return result;
}