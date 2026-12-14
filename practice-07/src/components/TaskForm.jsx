import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => ({
    title: initialTask?.title ?? '',
    priority: initialTask?.priority ?? 'medium',
    categoryId: initialTask?.categoryId != null ? String(initialTask.categoryId) : '',
  }));
  const [errors, setErrors] = useState({});

  const isEdit = Boolean(initialTask);

  function change(field) {
    return (e) => {
      setDraft(prev => ({ ...prev, [field]: e.target.value }));
    };
  }

  function submit(e) {
    e.preventDefault();
    const result = validateTaskDraft(draft, categories);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const saveErrors = onSave?.(result.value);
    if (saveErrors) setErrors(saveErrors);
  }

  return (
    <section aria-label="Форма задачи">
      <h2>{isEdit ? 'Редактирование задачи' : 'Новая задача'}</h2>
      <form onSubmit={submit} noValidate>
        <label>
          Название
          <input type="text" value={draft.title} onChange={change('title')} />
        </label>
        {errors.title && <p className="error" role="alert">{errors.title}</p>}

        <label>
          Приоритет
          <select value={draft.priority} onChange={change('priority')}>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
          </select>
        </label>
        {errors.priority && <p className="error" role="alert">{errors.priority}</p>}

        <label>
          Категория
          <select value={draft.categoryId} onChange={change('categoryId')}>
            <option value="">Выберите категорию</option>
            {categories.map(c => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>
        </label>
        {errors.categoryId && <p className="error" role="alert">{errors.categoryId}</p>}

        <div className="actions">
          <button type="submit">{isEdit ? 'Сохранить' : 'Добавить'}</button>
          {isEdit && (
            <button type="button" onClick={onCancel}>Отмена</button>
          )}
        </div>
      </form>
    </section>
  );
}