-- Q1: полный список с названием категории.
SELECT t.id, t.title, t.completed, t.priority, t.category_id AS "categoryId", c.name AS category_name FROM public.tasks t JOIN public.categories c ON c.id=t.category_id ORDER BY t.id;
-- Q2: незавершённые high в категории 2.
SELECT id, title, completed, priority, category_id AS "categoryId" FROM public.tasks WHERE completed=false AND priority='high' AND category_id=2 ORDER BY id;
-- Q3: название содержит ПРОВЕР без учёта регистра.
SELECT id, title, completed, priority, category_id AS "categoryId" FROM public.tasks WHERE title ILIKE '%ПРОВЕР%' ORDER BY id;
-- Q4: число задач в каждой категории, включая пустые.
SELECT c.id, c.name, count(t.id) AS task_count FROM public.categories c LEFT JOIN public.tasks t ON t.category_id=c.id GROUP BY c.id,c.name ORDER BY c.id;
-- Q5: выполненные и невыполненные задачи по категориям.
SELECT c.id,c.name,count(t.id) FILTER (WHERE t.completed) AS completed_count,count(t.id) FILTER (WHERE NOT t.completed) AS pending_count FROM public.categories c LEFT JOIN public.tasks t ON t.category_id=c.id GROUP BY c.id,c.name ORDER BY c.id;
-- Q6: категории минимум с четырьмя задачами.
SELECT c.id,c.name,count(t.id) AS task_count FROM public.categories c JOIN public.tasks t ON t.category_id=c.id GROUP BY c.id,c.name HAVING count(t.id)>=4 ORDER BY c.id;
-- Q7: задача id 4 с categoryId.
SELECT id,title,completed,priority,category_id AS "categoryId" FROM public.tasks WHERE id=4 ORDER BY id;
