import { useState, useEffect, useCallback } from 'react';
import {
  fetchTasks,
  fetchCategories,
  createTask,
  editTask,
  toggleTaskRequest,
  deleteTaskRequest,
} from '../api/tasks-api.js';

export function useTaskData(filters) {
  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [tasksData, categoriesData] = await Promise.all([
        fetchTasks(filters),
        fetchCategories(),
      ]);
      setTasks(tasksData);
      setCategories(categoriesData);
    } catch (err) {
      setError(err.message || 'Ошибка загрузки');
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const addTask = useCallback(async (value) => {
    await createTask(value);
    await load();
  }, [load]);

  const updateTask = useCallback(async (id, value) => {
    await editTask(id, value);
    await load();
  }, [load]);

  const toggleTask = useCallback(async (id) => {
    await toggleTaskRequest(id);
    await load();
  }, [load]);

  const removeTask = useCallback(async (id) => {
    await deleteTaskRequest(id);
    await load();
  }, [load]);

  return {
    tasks,
    categories,
    isLoading,
    error,
    reload: load,
    addTask,
    updateTask,
    toggleTask,
    removeTask,
  };
}