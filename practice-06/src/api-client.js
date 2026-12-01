export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

const JSON_CONTENT_TYPE = /^application\/(?:[\w.+-]+\+)?json\b/i;
const ALLOWED_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

// Соединяет абсолютный baseUrl, путь и непустые query-параметры.
// Значения кодируются средствами URL и URLSearchParams, а не вручную.
export function buildUrl(baseUrl, path, query = {}) {
  const base = String(baseUrl).replace(/\/+$/, "");
  const relative = String(path).replace(/^\/+/, "");
  const url = new URL(`${base}/${relative}`);

  for (const [name, value] of Object.entries(query ?? {})) {
    // false и 0 — значимые значения, пропускаются только «пустые».
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(name, String(value));
  }
  return url.toString();
}

function normalizeBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string" || baseUrl.trim() === "") {
    throw new TypeError("baseUrl должен быть непустой строкой.");
  }
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть абсолютным адресом.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TypeError("baseUrl должен использовать http или https.");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new TypeError("baseUrl не должен содержать query или hash.");
  }
  return url.toString().replace(/\/+$/, "");
}

function checkTimeout(value, name = "timeoutMs") {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TypeError(`${name} должен быть положительным целым числом.`);
  }
  return value;
}

// Пытается прочитать тело ошибки как JSON формата { error: { code, message, details } }.
async function readErrorBody(response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (!JSON_CONTENT_TYPE.test(contentType)) return null;
  try {
    const payload = JSON.parse(await response.text());
    const error = payload?.error;
    return error && typeof error === "object" ? error : null;
  } catch {
    return null;
  }
}

// requestJson(path, { method, query, body, signal, timeoutMs } = {})
// поддерживает GET, POST, PATCH и DELETE; ответ 204 преобразуется в null.
// fetchFn передаётся явно, чтобы модуль можно было проверить без реальной сети.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  const normalizedBase = normalizeBaseUrl(baseUrl);
  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }
  const defaultTimeout = checkTimeout(timeoutMs);

  async function requestJson(path, {
    method = "GET",
    query = {},
    body,
    signal,
    timeoutMs: requestTimeout = defaultTimeout,
  } = {}) {
    const httpMethod = typeof method === "string" ? method.toUpperCase() : "";
    if (!ALLOWED_METHODS.has(httpMethod)) {
      throw new TypeError("method должен быть GET, POST, PATCH или DELETE.");
    }
    if (httpMethod === "GET" && body !== undefined) {
      throw new TypeError("У GET-запроса не может быть тела.");
    }
    checkTimeout(requestTimeout);
    if (signal !== undefined && !(signal instanceof AbortSignal)) {
      throw new TypeError("signal должен быть AbortSignal.");
    }

    const url = buildUrl(normalizedBase, path, query);

    // Content-Type добавляется только тогда, когда тело действительно есть.
    const headers = { Accept: "application/json" };
    const init = { method: httpMethod, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }

    // Собственный контроллер объединяет тайм-аут и внешнюю отмену.
    // Флаг timedOut позволяет отличить одну причину от другой.
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new DOMException("Превышено время ожидания", "TimeoutError"));
    }, requestTimeout);
    const onExternalAbort = () => controller.abort(signal.reason);
    if (signal?.aborted) {
      onExternalAbort();
    } else {
      signal?.addEventListener("abort", onExternalAbort, { once: true });
    }

    const abortError = (cause) => (timedOut
      ? new ApiError(`Превышено время ожидания ответа (${requestTimeout} мс).`, {
        kind: "timeout", url, cause,
      })
      : new ApiError("Запрос отменён.", { kind: "aborted", url, cause }));

    try {
      let response;
      try {
        response = await fetchFn(url, { ...init, signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted) throw abortError(error);
        throw new ApiError("Сетевая ошибка: сервер недоступен.", {
          kind: "network", url, cause: error,
        });
      }

      if (!(response instanceof Response)) {
        throw new ApiError("fetchFn вернул значение, не являющееся Response.", {
          kind: "invalid-response", url,
        });
      }

      try {
        // HTTP-статус важнее формата тела: сначала классифицируем ошибку.
        if (!response.ok) {
          const body = await readErrorBody(response);
          throw new ApiError(
            typeof body?.message === "string" && body.message
              ? body.message
              : `HTTP ${response.status}`,
            {
              kind: "http",
              status: response.status,
              code: typeof body?.code === "string" ? body.code : null,
              details: body?.details ?? null,
              url,
            },
          );
        }

        if (response.status === 204 || response.status === 205) return null;

        const contentType = response.headers.get("content-type") ?? "";
        if (!JSON_CONTENT_TYPE.test(contentType)) {
          throw new ApiError(`Ожидался JSON, получен Content-Type: ${contentType || "нет"}.`, {
            kind: "invalid-response", status: response.status, url,
          });
        }

        const text = await response.text();
        try {
          return JSON.parse(text);
        } catch (error) {
          throw new ApiError("Ответ сервера не является корректным JSON.", {
            kind: "invalid-response", status: response.status, url, cause: error,
          });
        }
      } catch (error) {
        if (error instanceof ApiError) throw error;
        // Чтение тела тоже может прерваться тайм-аутом или отменой.
        if (controller.signal.aborted) throw abortError(error);
        throw new ApiError("Не удалось прочитать ответ сервера.", {
          kind: "network", url, cause: error,
        });
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onExternalAbort);
    }
  }

  return Object.freeze({ requestJson });
}
