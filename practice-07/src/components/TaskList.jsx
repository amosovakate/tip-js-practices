import TaskItem from './TaskItem.jsx';

export default function TaskList({ tasks, categories, onToggle, onEdit, onDelete }) {
  const nameById = new Map(categories.map(c => [c.id, c.name]));
  return (
    <section aria-label="Список задач">
      <h2>Задачи</h2>
      {tasks.length === 0 ? (
        <p>Задачи не найдены.</p>
      ) : (
        <ul>
          {tasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={nameById.get(task.categoryId) ?? 'Без категории'}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}