// КР2, задание 3: получение задач с сервера (ПР5). Сначала: npm start.
import { createApiClient } from "./src/api-client.js";
import { createTaskApi } from "./src/task-api.js";

const client = createApiClient({ baseUrl: "http://127.0.0.1:5505/api", timeoutMs: 2000 });
const api = createTaskApi(client);

try {
  const { tasks, meta } = await api.getTasks({ completed: false, priority: "high" });
  console.log("id:", tasks.map((task) => task.id));
  console.log("meta.total:", meta.total);
  console.log("meta.filters:", meta.filters);
} catch (error) {
  console.error("Ошибка:", error.kind, error.message);
  process.exitCode = 1;
}
