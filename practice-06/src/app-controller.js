import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

const API_METHODS = [
  "loadInitialData", "getTasks", "createTask", "updateTask",
  "setTaskCompleted", "deleteTask", "resetDemoData",
];
const VIEW_METHODS = [
  "setListState", "setTasks", "setCategories", "setTotal",
  "setFormTask", "showFormErrors", "setMutationPending", "notify",
];

function requireMethods(target, names, label) {
  if (!target || typeof target !== "object") throw new TypeError(`${label} должен быть объектом.`);
  for (const name of names) {
    if (typeof target[name] !== "function") throw new TypeError(`${label}.${name} должен быть функцией.`);
  }
}

// view — адаптер из dom-app.js. Контроллер не должен обращаться к document.
// Обязательные методы результата:
// start, applyFilters, refresh, submit, beginEdit, cancelEdit,
// toggleTask, deleteTask, resetData и destroy.
export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  requireMethods(api, API_METHODS, "api");
  requireMethods(view, VIEW_METHODS, "view");
  if (typeof validateDraft !== "function") throw new TypeError("validateDraft должен быть функцией.");

  const state = {
    tasks: [],
    categories: null, // null — категории ещё ни разу не были получены
    filters: {},
    editingId: null,
  };
  let loadController = null;
  let loadToken = 0;
  let mutationPending = false;
  let destroyed = false;

  // Загружает список с текущими фильтрами. Каждый вызов отменяет
  // предыдущий запрос и получает собственный номер (token): ответ
  // с устаревшим номером не изменяет интерфейс, даже если пришёл позже.
  async function load() {
    if (destroyed) return;
    loadController?.abort();
    const controller = new AbortController();
    loadController = controller;
    const token = ++loadToken;
    const isCurrent = () => !destroyed && token === loadToken;

    view.setListState("loading");
    try {
      const filters = { ...state.filters };
      let result;
      if (state.categories === null) {
        result = await api.loadInitialData(filters, { signal: controller.signal });
        if (!isCurrent()) return;
        state.categories = result.categories;
        view.setCategories(result.categories);
      } else {
        result = await api.getTasks(filters, { signal: controller.signal });
        if (!isCurrent()) return;
      }

      state.tasks = result.tasks;
      view.setTasks(result.tasks, state.categories);
      view.setTotal(result.meta?.total ?? result.tasks.length);
      view.setListState(result.tasks.length > 0 ? "ready" : "empty");
    } catch (error) {
      // Отменённый или устаревший запрос пользователю не показывается.
      if (!isCurrent() || (error instanceof ApiError && error.kind === "aborted")) return;
      view.setListState("error", messageForError(error));
    } finally {
      if (loadController === controller) loadController = null;
    }
  }

  // Общая схема мутации: блокировка кнопок → запрос → сообщение →
  // повторная загрузка списка у сервера с текущими фильтрами.
  async function mutate(action, successMessage) {
    if (destroyed || mutationPending) return false;
    mutationPending = true;
    view.setMutationPending(true);
    view.notify("");
    try {
      await action();
      view.notify(successMessage, "success");
      await load();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION_ERROR" && error.details) {
        view.showFormErrors(error.details);
      }
      view.notify(messageForError(error), "error");
      return false;
    } finally {
      mutationPending = false;
      view.setMutationPending(false);
    }
  }

  function findTask(id) {
    return state.tasks.find((task) => task.id === id) ?? null;
  }

  function resetForm() {
    state.editingId = null;
    view.setFormTask(null);
    view.showFormErrors({});
  }

  return Object.freeze({
    start(filters = {}) {
      state.filters = { ...filters };
      return load();
    },

    applyFilters(filters = {}) {
      state.filters = { ...filters };
      return load();
    },

    // Если категории ещё не получены, load() снова выполнит начальную загрузку.
    refresh() {
      return load();
    },

    async submit(draft) {
      const result = validateDraft(draft, state.categories ?? []);
      view.showFormErrors(result.errors);
      if (!result.valid) return false;

      const editingId = state.editingId;
      const ok = await mutate(
        () => (editingId === null
          ? api.createTask(result.value)
          : api.updateTask(editingId, result.value)),
        editingId === null ? "Задача добавлена." : "Изменения сохранены.",
      );
      if (ok) resetForm();
      return ok;
    },

    beginEdit(id) {
      const task = findTask(id);
      if (!task) {
        view.notify("Задача не найдена в текущем списке. Обновите список.", "error");
        return;
      }
      state.editingId = id;
      view.showFormErrors({});
      view.setFormTask(task);
    },

    cancelEdit() {
      resetForm();
    },

    async toggleTask(id) {
      const task = findTask(id);
      if (!task) return false;
      return mutate(
        () => api.setTaskCompleted(id, !task.completed),
        task.completed ? "Задача возвращена в работу." : "Задача отмечена выполненной.",
      );
    },

    async deleteTask(id) {
      const ok = await mutate(() => api.deleteTask(id), "Задача удалена.");
      if (ok && state.editingId === id) resetForm();
      return ok;
    },

    async resetData() {
      const ok = await mutate(() => api.resetDemoData(), "Учебные данные восстановлены.");
      if (ok) resetForm();
      return ok;
    },

    destroy() {
      destroyed = true;
      loadController?.abort();
      loadController = null;
    },
  });
}
