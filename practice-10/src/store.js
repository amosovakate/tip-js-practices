import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

export function createStore() {
  const initialTasks = seedTasks.map(task => ({ ...task }));
  const initialCategories = seedCategories.map(category => ({ ...category }));

  let tasks = initialTasks.map(task => ({ ...task }));
  const categories = initialCategories;
  let nextId = tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;

  return {
    listTasks: filters => selectTasks(tasks, filters).map(t => ({ ...t })),
    getTask: id => {
      const task = findTask(tasks, id);
      return task ? { ...task } : null;
    },
    listCategories: () => categories.map(c => ({ ...c })),
    createTask: value => {
      const task = { id: nextId++, ...value, completed: false };
      tasks = [...tasks, task];
      return { ...task };
    },
    updateTask: (id, changes) => {
      const index = tasks.findIndex(t => t.id === id);
      if (index === -1) return null;
      const updated = { ...tasks[index], ...changes };
      tasks = tasks.map(t => (t.id === id ? updated : t));
      return { ...updated };
    },
    deleteTask: id => {
      const exists = tasks.some(t => t.id === id);
      if (!exists) return false;
      tasks = tasks.filter(t => t.id !== id);
      return true;
    },
    reset: () => {
      tasks = initialTasks.map(task => ({ ...task }));
      nextId = tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
      return { reset: true, total: tasks.length };
    },
  };
}