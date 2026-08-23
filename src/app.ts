import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import type { RequestHandler } from 'express';
import * as helmetModule from 'helmet';
import hpp from 'hpp';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';

import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { AppError } from './errors/app-error.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { documentationLimiter, globalApiLimiter } from './middlewares/rate-limit.js';
import { apiRouter } from './routes/index.js';

type HelmetFactory = (options?: { contentSecurityPolicy?: boolean }) => RequestHandler;

// Vercel's Express builder resolves Helmet's conditional CJS/ESM declaration as a
// module namespace. The runtime default export is the callable middleware factory.
const helmet = helmetModule.default as unknown as HelmetFactory;
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const openApiDocument = YAML.load(path.join(currentDirectory, 'docs', 'openapi.yaml')) as object;
const allowedOrigins = new Set(
  [env.FRONTEND_URL, ...(env.CORS_ORIGIN?.split(',') ?? [])]
    .filter((origin): origin is string => Boolean(origin))
    .map((origin) => new URL(origin.trim()).origin),
);

export const app = express();

app.set('trust proxy', 1);
app.set('query parser', 'simple');
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false }));
app.use(
  pinoHttp({
    logger,
    genReqId(_request, response) {
      const requestId = randomUUID();
      response.setHeader('X-Request-ID', requestId);
      return requestId;
    },
  }),
);
app.use('/api/v1', globalApiLimiter);
app.use('/docs', documentationLimiter);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Origen no permitido por CORS.'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-CSRF-Token'],
    exposedHeaders: ['X-Request-ID'],
    maxAge: 86_400,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: '20kb' }));
app.use(hpp());

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.use('/api/v1', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
