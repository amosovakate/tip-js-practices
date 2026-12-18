-- Вариант 1 (33 -> ((33-1) % 8)+1 = 1): незавершённые задачи категории «Учёба».
SELECT t.id,t.title,t.completed,t.priority,t.category_id AS "categoryId",c.name AS category_name
FROM public.tasks t JOIN public.categories c ON c.id=t.category_id
WHERE t.completed=false AND c.name='Учёба' ORDER BY t.id;
-- Ожидаемые id на исходном наборе: 7 и 13.
