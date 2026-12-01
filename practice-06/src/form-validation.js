const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Возвращает { valid, value, errors }.
// value содержит нормализованные title, priority и числовой categoryId.
export function validateTaskDraft(draft, categories) {
  const errors = {};
  const source = draft && typeof draft === "object" ? draft : {};
  const knownIds = new Set((Array.isArray(categories) ? categories : []).map((item) => item.id));

  const title = typeof source.title === "string" ? source.title.trim() : "";
  if (title.length < 1) errors.title = "Введите название задачи.";
  else if (title.length > 100) errors.title = "Название не должно быть длиннее 100 символов.";

  const { priority } = source;
  if (!ALLOWED_PRIORITIES.has(priority)) errors.priority = "Выберите приоритет из списка.";

  // Значение select приходит строкой, поэтому приводится к числу.
  const rawCategory = source.categoryId;
  const categoryId = typeof rawCategory === "number"
    ? rawCategory
    : /^[1-9]\d*$/.test(String(rawCategory ?? "")) ? Number(rawCategory) : NaN;
  if (!Number.isSafeInteger(categoryId) || !knownIds.has(categoryId)) {
    errors.categoryId = "Выберите существующую категорию.";
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority, categoryId } : null,
    errors,
  };
}
