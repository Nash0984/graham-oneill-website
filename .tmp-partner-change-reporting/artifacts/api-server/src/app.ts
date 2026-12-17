import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type Express, type Request} from 'express';
import cors from 'cors';
import pinoHttp from 'pino-http';
import {
  MAX_REQUEST_BYTES,
  checkDatabaseReadiness,
  type PartnerApiRuntimeOptions,
} from './partner-api.js';
import {createPartnerApiMiddleware} from './partner-api-middleware';
import {logger} from './lib/logger';
import {getZ3PoolStats} from './eligibility/z3-engine.js';

export interface AppRuntimeOptions extends PartnerApiRuntimeOptions {
  /**
   * Directory containing the built static frontend (`index.html`, `consent.html`).
   * Pass `false` to disable static serving, or a path string to override the default.
   */
  staticDir?: string | false;
  /**
   * Serve built static assets and attach anti-framing security headers.
   * Defaults to `true` when `NODE_ENV === "production"`.
   */
  serveStatic?: boolean;
}

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const defaultStaticDir = path.resolve(
  moduleDir,
  '../../partner-change-reporting/dist/public',
);

export function resolveClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim();
  }

  const forwarded = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded)
    ? forwarded[forwarded.length - 1]
    : forwarded;
  if (typeof rawForwarded === 'string' && rawForwarded.trim()) {
    const addresses = rawForwarded
      .split(',')
      .map(entry => entry.trim())
      .filter(Boolean);
    if (addresses.length > 0) {
      return addresses[addresses.length - 1]!;
    }
  }

  return req.socket.remoteAddress || 'unknown';
}

export function createApp(options?: AppRuntimeOptions): Express {
  const app: Express = express();
  app.disable('x-powered-by');

  const isProduction =
    options?.serveStatic ?? process.env['NODE_ENV'] === 'production';

  app.use(
    pinoHttp({
      logger,
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
          };
        },
        res(res) {
          return {
            statusCode: res.statusCode,
          };
        },
      },
      autoLogging: false,
    }),
  );
  app.use(
    cors({
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Content-Digest',
        'Signature-Input',
        'Signature',
        'Authorization',
        'X-Session-Mode',
      ],
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (isProduction) {
      res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
      res.setHeader('X-Frame-Options', 'DENY');
    }
    next();
  });
  app.use(
    express.raw({
      type: () => true,
      limit: MAX_REQUEST_BYTES,
      inflate: false,
    }),
  );

  app.get('/api/healthz', async (_req, res) => {
    const databaseReady = await checkDatabaseReadiness(options);
    const runtimeEnv = options?.env || process.env;
    const engineReady =
      runtimeEnv.PLATFORM_HEALTH_MODE === 'central' ||
      getZ3PoolStats().readyWorkers > 0;
    const ready = databaseReady && engineReady;
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'unavailable',
    });
  });

  app.use(createPartnerApiMiddleware(resolveClientIp, options));

  if (isProduction && options?.staticDir !== false) {
    const resolvedStaticDir =
      options?.staticDir || process.env['STATIC_DIR'] || defaultStaticDir;
    if (fs.existsSync(path.join(resolvedStaticDir, 'index.html'))) {
      app.use(
        express.static(resolvedStaticDir, {
          index: 'index.html',
          extensions: ['html'],
        }),
      );
      app.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (
          req.path === '/api' ||
          req.path.startsWith('/api/') ||
          req.path === '/v1' ||
          req.path.startsWith('/v1/') ||
          req.path === '/openapi.json' ||
          path.extname(req.path) !== ''
        ) {
          return next();
        }
        return res.sendFile(path.join(resolvedStaticDir, 'index.html'));
      });
    }
  }

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (res.headersSent) return next(err);

      const error = err as {type?: string};
      if (error.type === 'entity.too.large') {
        return res
          .status(413)
          .set('Connection', 'close')
          .json({success: false, error: 'Request body is over 1 MB.'});
      }
      if (error.type === 'encoding.unsupported') {
        return res.status(415).json({
          success: false,
          error: 'Compressed request bodies are not supported.',
        });
      }

      logger.error(
        {
          requestId: req.id,
          errorType: err instanceof Error ? err.name : 'UnknownError',
        },
        'Request processing failed',
      );
      return res.status(500).json({success: false, error: 'Internal error.'});
    },
  );

  return app;
}

const app = createApp();
export default app;
