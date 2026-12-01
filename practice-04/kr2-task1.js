// КР2, задание 1: проверка названия задачи (ПР4).
import { validateTaskDraft } from "./src/form-validation.js";

const tasks = [];

const result1 = validateTaskDraft({ id: "20", title: " Изучить localStorage ", priority: "high" }, tasks);
console.log("Вызов 1 (title = \" Изучить localStorage \"):");
console.log("  ok:", result1.ok);
console.log("  value.title:", JSON.stringify(result1.value?.title));

const result2 = validateTaskDraft({ id: "20", title: " ", priority: "high" }, tasks);
console.log("Вызов 2 (title = \" \"):");
console.log("  ok:", result2.ok);
console.log("  errors.title:", JSON.stringify(result2.errors?.title));
