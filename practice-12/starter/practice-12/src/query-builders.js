
export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

// В LIKE/ILIKE символы %, _ и \ имеют специальный смысл. API ПР10 выполнял
// буквальный поиск подстроки, поэтому перед добавлением % их нужно экранировать.
export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function buildListTasksQuery(filters) {
  const conditions = [];
  const values = [];
  const add = (sql, value) => { values.push(value); conditions.push(sql.replace('?', `$${values.length}`)); };
  if (filters.completed !== null && filters.completed !== undefined) add('completed = ?', filters.completed);
  if (filters.priority !== null && filters.priority !== undefined) add('priority = ?', filters.priority);
  if (filters.categoryId !== null && filters.categoryId !== undefined) add('category_id = ?', filters.categoryId);
  if (filters.q) add(`title ILIKE ? ESCAPE '\\'`, `%${escapeLikePattern(filters.q)}%`);
  return { text: `SELECT ${taskColumns} FROM public.tasks${conditions.length ? ` WHERE ${conditions.join(' AND ')}` : ''} ORDER BY id`, values };
}

export function buildUpdateTaskQuery(id, changes) {
  const mapping = [['title','title'],['completed','completed'],['priority','priority'],['categoryId','category_id']];
  const values = [];
  const sets = [];
  for (const [key,column] of mapping) if (Object.hasOwn(changes,key)) { values.push(changes[key]); sets.push(`${column} = $${values.length}`); }
  if (!sets.length) throw new TypeError('Для UPDATE требуется хотя бы одно поле.');
  values.push(id);
  return { text: `UPDATE public.tasks SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING ${taskColumns}`, values };
}
