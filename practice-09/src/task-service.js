// Все фильтры объединяются через И. Исходный массив не изменяется.
export function selectTasks(tasks, filters) {
  const { completed, priority, categoryId, q } = filters ?? {};
  const query = typeof q === 'string' ? q.trim().toLowerCase() : '';

  return tasks.filter(task => {
    if (completed !== null && completed !== undefined && task.completed !== completed) return false;
    if (priority !== null && priority !== undefined && task.priority !== priority) return false;
    if (categoryId !== null && categoryId !== undefined && task.categoryId !== categoryId) return false;
    if (query && !String(task.title).toLowerCase().includes(query)) return false;
    return true;
  });
}

// Поиск по полю id, не по индексу. Возвращает задачу или null.
export function findTask(tasks, id) {
  return tasks.find(task => task.id === id) ?? null;
}