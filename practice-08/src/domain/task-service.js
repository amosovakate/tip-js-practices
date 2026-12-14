// Чистые функции: без React, DOM, сети, случайных значений и изменения аргументов.

const PRIORITIES = ['low', 'medium', 'high'];

export function validateTaskDraft(draft, categories) {
  const errors = {};
  const d = draft ?? {};

  // title
  let title = typeof d.title === 'string' ? d.title.trim() : '';
  if (typeof d.title !== 'string' || title.length === 0) {
    errors.title = 'Название обязательно и не должно быть пустым';
  } else if (title.length > 100) {
    errors.title = 'Название не должно превышать 100 символов';
  }

  // priority
  const priority = d.priority;
  if (!PRIORITIES.includes(priority)) {
    errors.priority = 'Приоритет должен быть low, medium или high';
  }

  // categoryId
  let categoryId = d.categoryId;
  if (typeof categoryId === 'string') {
    if (categoryId.trim() === '' || !/^\d+$/.test(categoryId.trim())) {
      errors.categoryId = 'Категория должна быть целым числом';
      categoryId = NaN;
    } else {
      categoryId = Number(categoryId.trim());
    }
  }
  if (!errors.categoryId) {
    if (typeof categoryId !== 'number' || !Number.isInteger(categoryId)) {
      errors.categoryId = 'Категория должна быть целым числом';
    } else if (!Array.isArray(categories) || !categories.some(c => c.id === categoryId)) {
      errors.categoryId = 'Категория не найдена';
    }
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority, categoryId } : null,
    errors,
  };
}

export function selectTasks(tasks, filters) {
  const f = filters ?? {};
  const q = typeof f.q === 'string' ? f.q.trim().toLowerCase() : '';
  const completed = f.completed;
  const priority = f.priority;
  const categoryId = f.categoryId;

  return tasks.filter(task => {
    if (q && !String(task.title).toLowerCase().includes(q)) return false;
    if (completed === 'true' && task.completed !== true) return false;
    if (completed === 'false' && task.completed !== false) return false;
    if (priority && task.priority !== priority) return false;
    if (categoryId !== '' && categoryId != null) {
      if (Number(categoryId) !== task.categoryId) return false;
    }
    return true;
  });
}

export function getTaskStats(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  return { total, completed, active: total - completed };
}

export function addTask(tasks, value, id) {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new Error('id должен быть положительным целым числом');
  }
  if (tasks.some(t => t.id === id)) {
    throw new Error('Задача с таким id уже существует');
  }
  const newTask = {
    id,
    title: value.title,
    priority: value.priority,
    categoryId: value.categoryId,
    completed: false,
  };
  return [...tasks, newTask];
}

export function updateTask(tasks, id, value) {
  let changed = false;
  const next = tasks.map(task => {
    if (task.id !== id) return task;
    changed = true;
    return {
      ...task,
      title: value.title,
      priority: value.priority,
      categoryId: value.categoryId,
    };
  });
  return changed ? next : tasks;
}

export function toggleTask(tasks, id) {
  let changed = false;
  const next = tasks.map(task => {
    if (task.id !== id) return task;
    changed = true;
    return { ...task, completed: !task.completed };
  });
  return changed ? next : tasks;
}

export function removeTask(tasks, id) {
  const next = tasks.filter(task => task.id !== id);
  return next.length === tasks.length ? tasks : next;
}