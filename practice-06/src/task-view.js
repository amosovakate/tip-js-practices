const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  // Пользовательские данные — только через textContent, без innerHTML.
  if (text !== undefined) node.textContent = text;
  return node;
}

function actionButton(action, label) {
  const button = element("button");
  button.type = "button";
  button.dataset.action = action;
  button.append(element("span", "action-label", label));
  return button;
}

export function createTaskElement(task, category) {
  const item = element("li", "task-card");
  item.dataset.taskId = String(task.id);
  if (task.completed) item.classList.add("is-completed");

  const meta = element("p", "task-meta");
  meta.append(
    element("span", "task-status", task.completed ? "Выполнена" : "В работе"),
    element("span", "task-priority", `Приоритет: ${PRIORITY_LABELS[task.priority] ?? task.priority}`),
  );
  const categoryLine = element("span", "");
  categoryLine.append("Категория: ", element("span", "task-category", category?.name ?? "Неизвестно"));
  meta.append(categoryLine, element("span", "task-id", `№ ${task.id}`));

  const actions = element("div", "task-actions");
  actions.append(
    actionButton("toggle", task.completed ? "Вернуть в работу" : "Отметить выполненной"),
    actionButton("edit", "Изменить"),
    actionButton("delete", "Удалить"),
  );

  item.append(element("h3", "task-title", task.title), meta, actions);
  return item;
}

export function renderTaskList(list, tasks, categories) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  // replaceChildren заменяет содержимое целиком: старые карточки не накапливаются.
  list.replaceChildren(...tasks.map((task) => createTaskElement(task, byId.get(task.categoryId))));
}
