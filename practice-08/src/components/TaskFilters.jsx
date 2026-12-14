export default function TaskFilters({ filters, categories, onChange }) {
  const update = (field) => (e) => {
    onChange({ ...filters, [field]: e.target.value });
  };
  const reset = () => onChange({ q: '', completed: '', priority: '', categoryId: '' });

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>
      <label>
        Поиск
        <input type="search" value={filters.q} onChange={update('q')} />
      </label>
      <label>
        Статус
        <select value={filters.completed} onChange={update('completed')}>
          <option value="">Все</option>
          <option value="false">Невыполненные</option>
          <option value="true">Выполненные</option>
        </select>
      </label>
      <label>
        Приоритет
        <select value={filters.priority} onChange={update('priority')}>
          <option value="">Все</option>
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>
      </label>
      <label>
        Категория
        <select value={filters.categoryId} onChange={update('categoryId')}>
          <option value="">Все</option>
          {categories.map(c => (
            <option key={c.id} value={String(c.id)}>{c.name}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={reset}>Сбросить фильтры</button>
    </section>
  );
}