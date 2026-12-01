import { setTaskCompleted } from "./src/task-service.js";
import { demoTasks } from "./src/data.js";

// 1. Проверка изменения (id = 4, ставим true)
const result = setTaskCompleted(demoTasks, 4, true);
if (result.ok) {
  const changed = result.tasks.find(t => t.id === 4);
  const original = demoTasks.find(t => t.id === 4);
  console.log("Новый статус (id=4):", changed.completed); // true
  console.log("Статус в исходном массиве:", original.completed); // false
} else {
  console.log("Ошибка:", result.error);
}

// 2. Проверка отказа (id = 777)
const failResult = setTaskCompleted(demoTasks, 777, true);
console.log("Результат для id=777:", failResult);