// Собственные проверки ПР5: случаи, которых нет в готовых наборах.
import assert from "node:assert/strict";
import { createApiServer } from "../api/server.mjs";
import { ApiError, createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";
import { variantFilters, variantNumber } from "../src/variant.js";

let passed = 0;
let failed = 0;

async function check(name, action) {
  try {
    await action();
    passed += 1;
    console.log(`OK: ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(error.stack ?? error.message);
  }
}

async function expectApiError(action, kind, status = null) {
  let caught;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof ApiError, "Ожидался экземпляр ApiError");
  assert.equal(caught.kind, kind);
  if (status !== null) assert.equal(caught.status, status);
  return caught;
}

const server = createApiServer();
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/api`;
const client = createApiClient({ baseUrl, timeoutMs: 1000 });
const api = createTaskApi(client);

try {
  await check(`C1. индивидуальный вариант ${variantNumber}: ${JSON.stringify(variantFilters)}`, async () => {
    const { tasks, categories, meta } = await api.loadInitialData(variantFilters);
    assert.deepEqual(tasks.map((task) => task.id), [4, 7, 13, 19, 22, 28, 34]);
    assert.equal(meta.total, 7);
    assert.equal(meta.filters.completed, false);
    assert.equal(categories.length, 3);
  });

  await check("C2. собственная комбинация: completed=true, priority=high, q=«ОШИБ»", async () => {
    const { tasks, meta } = await api.getTasks({
      completed: true,
      priority: "high",
      q: "  ОШИБ ",
    });
    assert.deepEqual(tasks.map((task) => task.id), [25]);
    assert.deepEqual(meta.filters, {
      completed: true,
      priority: "high",
      categoryId: null,
      q: "ОШИБ",
    });
  });

  await check("C3. комбинация без совпадений возвращает пустой массив, а не ошибку", async () => {
    const { tasks, meta } = await api.getTasks({ categoryId: 3, priority: "high" });
    assert.deepEqual(tasks, []);
    assert.equal(meta.total, 0);
  });

  await check("C4. HTTP 404 CATEGORY_NOT_FOUND сохраняет код и детали", async () => {
    const error = await expectApiError(
      () => client.requestJson("/categories/99"),
      "http",
      404,
    );
    assert.equal(error.code, "CATEGORY_NOT_FOUND");
    assert.deepEqual(error.details, { id: 99 });
    assert.equal(error.url, `${baseUrl}/categories/99`);
  });

  await check("C5. HTTP 400 INVALID_ID и 404 ROUTE_NOT_FOUND различаются по code", async () => {
    const invalidId = await expectApiError(() => client.requestJson("/tasks/abc"), "http", 400);
    assert.equal(invalidId.code, "INVALID_ID");
    const noRoute = await expectApiError(() => client.requestJson("/missing"), "http", 404);
    assert.equal(noRoute.code, "ROUTE_NOT_FOUND");
  });

  await check("C6. уже отменённый signal даёт aborted, а не timeout или network", async () => {
    const controller = new AbortController();
    controller.abort();
    await expectApiError(
      () => client.requestJson("/tasks", { signal: controller.signal }),
      "aborted",
    );
  });

  await check("C7. ответ успевает раньше тайм-аута — ошибки нет", async () => {
    const payload = await client.requestJson("/debug/delay", {
      query: { ms: 20 },
      timeoutMs: 500,
    });
    assert.deepEqual(payload, { data: { delayedMs: 20 } });
  });

  await check("C8. граница длины q: 100 символов допустимо, пустой q не отправляется", async () => {
    const calls = [];
    const fake = createTaskApi({
      async requestJson(path, options) {
        calls.push(options.query);
        return { data: [], meta: { total: 0, filters: {} } };
      },
    });
    await fake.getTasks({ q: "x".repeat(100) });
    await fake.getTasks({ q: "   " });
    assert.equal(calls[0].q.length, 100);
    assert.deepEqual(calls[1], {});
  });

  await check("C9. схема: сервер вернул задачу с чужим id — invalid-response", async () => {
    const fake = createTaskApi({
      async requestJson() {
        return {
          data: { id: 7, title: "Чужая", completed: false, priority: "low", categoryId: 1 },
        };
      },
    });
    await expectApiError(() => fake.getTaskById(4), "invalid-response");
  });

  await check("C10. API остановлен — ошибка вида network", async () => {
    const stopped = createApiServer();
    await new Promise((resolve) => stopped.listen(0, "127.0.0.1", resolve));
    const deadPort = stopped.address().port;
    await new Promise((resolve) => stopped.close(resolve));
    const deadClient = createApiClient({ baseUrl: `http://127.0.0.1:${deadPort}/api` });
    const error = await expectApiError(() => deadClient.requestJson("/health"), "network");
    assert.ok(error.cause instanceof Error);
  });
} finally {
  await new Promise((resolve) => server.close(resolve));
}

console.log(`\nИтог собственных проверок: успешно ${passed}, ошибок ${failed}.`);
if (failed > 0) process.exitCode = 1;