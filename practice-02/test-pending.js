import { getPendingTasks } from "./src/task-service.js";
import { demoTasks } from "./src/data.js"; // Импортируем массив из вашего data.js

// Проверочный вызов 1: для demoTasks
const pending = getPendingTasks(demoTasks);
console.log("Запуск 1 (demoTasks):", pending.map(task => task.id));

// Проверочный вызов 2: для пустого массива
console.log("Запуск 2 (пустой массив):", getPendingTasks([]));
