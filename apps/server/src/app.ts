import { OpenAPIHono } from '@hono/zod-openapi';
import { createHealthResponse, HEALTH_PATH, SERVER_DEVICE_ID } from '@ib/shared';

import { createLoginLimiter } from './auth/login-limiter';
import { loadSessionUser } from './auth/session';
import { loadConfig, type ServerConfig } from './config';
import type { Db } from './db/client';
import { registerDocs } from './http/docs';
import { handleError, validationHook } from './http/errors';
import type { AppEnv } from './http/env';
import { securityHeaders } from './http/security';
import { registerAnimalRoutes } from './routes/animals';
import { registerAuthRoutes } from './routes/auth';
import { registerFarmerRoutes } from './routes/farmers';
import { registerLocationRoutes } from './routes/locations';
import { registerFeedbackRoutes } from './routes/feedback';
import { registerIsikhnasRoutes } from './routes/isikhnas';
import { registerReminderRoutes } from './routes/reminders';
import { registerServiceRequestRoutes } from './routes/service-requests';
import { registerSyncRoutes } from './routes/sync';
import { registerUserRoutes } from './routes/users';
import { registerQrCodeRoutes } from './routes/qr-codes';
import { registerSystemRoutes } from './routes/system';

export const SERVICE_NAME = 'ib-server';
export const API_VERSION = '1.0.0';

export interface AppDeps {
  db: Db;
  /** Waktu sekarang (ms). Diganti di tes. */
  now?: () => number;
  config?: Partial<ServerConfig>;
}

/**
 * Jam server yang tidak pernah mundur atau sama (+1 ms bila perlu), agar cursor pull berbasis
 * updated_at tidak melewatkan baris (docs/SYNC.md §4).
 */
export function monotonicClock(source: () => number = () => Date.now()): () => number {
  let last = 0;
  return () => {
    const t = source();
    last = t > last ? t : last + 1;
    return last;
  };
}

export function createApp({ db, now = monotonicClock(), config }: AppDeps) {
  const fullConfig = { ...loadConfig(), ...config };
  const app = new OpenAPIHono<AppEnv>({ defaultHook: validationHook });
  const loginLimiter = createLoginLimiter({
    maxAttempts: fullConfig.loginMaxAttempts,
    lockMs: fullConfig.loginLockMinutes * 60_000,
  });

  app.use('*', securityHeaders);
  app.onError(handleError);
  app.notFound((c) =>
    c.json({ error: { code: 'NOT_FOUND', message: 'Alamat API tidak ditemukan.' } }, 404),
  );

  app.use('/api/*', async (c, next) => {
    c.set('db', db);
    c.set('config', fullConfig);
    c.set('now', now);
    c.set('loginLimiter', loginLimiter);
    const deviceId = c.req.header('x-device-id')?.trim().slice(0, 100);
    c.set('deviceId', deviceId?.length ? deviceId : SERVER_DEVICE_ID); // string kosong → "server"
    await next();
  });
  app.use('/api/*', loadSessionUser);

  app.get(HEALTH_PATH, (c) => c.json(createHealthResponse(SERVICE_NAME, new Date(now()))));

  registerAuthRoutes(app);
  registerFarmerRoutes(app);
  registerLocationRoutes(app);
  registerAnimalRoutes(app);
  registerServiceRequestRoutes(app);
  registerReminderRoutes(app);
  registerSyncRoutes(app);
  registerUserRoutes(app);
  registerQrCodeRoutes(app);
  registerSystemRoutes(app);
  registerFeedbackRoutes(app);
  registerIsikhnasRoutes(app);

  app.openAPIRegistry.registerComponent('securitySchemes', 'cookieAuth', {
    type: 'apiKey',
    in: 'cookie',
    name: 'ib_session',
  });
  app.doc31('/api/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'IB Admin System API',
      version: API_VERSION,
      description:
        'API pencatatan reproduksi sapi. Semua endpoint (kecuali login dan health) butuh cookie sesi dari /api/auth/login. Error selalu berbentuk { error: { code, message, details? } }.',
    },
  });
  registerDocs(app, '/api/openapi.json');

  return app;
}

export type App = ReturnType<typeof createApp>;
