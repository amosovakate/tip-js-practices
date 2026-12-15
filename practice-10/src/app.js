import express from 'express';
import { createStore } from './store.js';
import { createRouter } from './routes.js';
import { ApiError, errorHandler } from './errors.js';

export function createApp({ store = createStore() } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('case sensitive routing', true);

  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Accept, Content-Type',
      'Access-Control-Expose-Headers': 'Location',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });

  app.use(express.json({
    limit: '16kb',
    type: 'application/json',
    strict: false,
    verify: (req, res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  }));

  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      return next(new ApiError(400, 'INVALID_JSON', 'Некорректный JSON в теле запроса.'));
    }
    if (err?.type === 'entity.too.large') {
      return next(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Тело запроса слишком большое.'));
    }
    if (err?.type === 'charset.unsupported' || err?.type === 'encoding.unsupported') {
      return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Неподдерживаемая кодировка.'));
    }
    return next(err);
  });

  app.use('/api', createRouter(store));
  app.use((req, res, next) => next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Маршрут не найден.')));
  app.use(errorHandler);
  return app;
}