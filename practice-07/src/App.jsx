import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import {
  validateTaskDraft,
  selectTasks,
  getTaskStats,
  addTask,
  updateTask,
  toggleTask,
  removeTask,
} from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);

  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = editingId == null ? null : tasks.find(t => t.id === editingId) ?? null;

  function nextId() {
    const maxId = tasks.reduce((max, t) => (t.id > max ? t.id : max), 0);
    return maxId + 1;
  }

  function handleSave(draft) {
    const result = validateTaskDraft(draft, categories);
    if (!result.valid) return result.errors;

    if (editingTask) {
      setTasks(prev => updateTask(prev, editingTask.id, result.value));
      setEditingId(null);
    } else {
      setTasks(prev => addTask(prev, result.value, nextId()));
    }
    return null;
  }

  function handleEdit(task) {
    setEditingId(task.id);
  }

  function handleCancel() {
    setEditingId(null);
  }

  function handleToggle(id) {
    setTasks(prev => toggleTask(prev, id));
  }

  function handleDelete(id) {
    setTasks(prev => removeTask(prev, id));
    if (editingId === id) setEditingId(null);
  }

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор.</p>
      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskForm
        key={editingTask ? editingTask.id : 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={handleCancel}
      />
      <TaskList
        tasks={visibleTasks}
        categories={categories}
        onToggle={handleToggle}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </main>
  );
}