import { useState } from 'react';
import { createInitialFilters } from './variant.js';
import { useTaskData } from './hooks/useTaskData.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';
import { getTaskStats } from './domain/task-service.js';

export default function App() {
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);

  const {
    tasks, categories, isLoading, error,
    addTask, updateTask, toggleTask, removeTask,
  } = useTaskData(filters);

  const stats = getTaskStats(tasks);
  const editingTask = editingId == null ? null : tasks.find(t => t.id === editingId) ?? null;

  async function handleSave(value) {
    try {
      if (editingTask) {
        await updateTask(editingTask.id, value);
        setEditingId(null);
      } else {
        await addTask(value);
      }
      return null;
    } catch (err) {
      return { form: err.message };
    }
  }

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР8: данные загружаются с API.</p>

      {isLoading && <p role="status">Загрузка...</p>}
      {error && <p role="alert">Ошибка: {error}</p>}

      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskForm
        key={editingTask ? editingTask.id : 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={() => setEditingId(null)}
      />
      <TaskList
        tasks={tasks}
        categories={categories}
        onToggle={toggleTask}
        onEdit={task => setEditingId(task.id)}
        onDelete={id => {
          removeTask(id);
          if (editingId === id) setEditingId(null);
        }}
      />
    </main>
  );
}