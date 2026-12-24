import express from 'express';
import Ajv from 'ajv';
import { createAuthMiddleware } from '../auth/middleware.js';
import { Problem } from '../errors.js';
import {
  preferenceSchema,
  reportSchema,
  emptySchema,
  uuidPattern,
} from './schemas.js';

const ajv = new Ajv({ allErrors: true, format: 'full' });
const schemas = {
  self: ajv.compile(preferenceSchema),
  report: ajv.compile(reportSchema),
  empty: ajv.compile(emptySchema),
};
const invalid = (field) =>
  new Problem(
    400,
    'validation',
    'Invalid request',
    'A companion request field is invalid.',
    [{ field, detail: 'is invalid or unsupported' }],
  );
/** @param {{verifyToken?:(token:string)=>Promise<{userId:string}|null>,service?:ReturnType<typeof import('./service.js').createCompanionsService>}} options */
export function createCompanionsRouter({ verifyToken, service } = {}) {
  const router = express.Router({ caseSensitive: true, strict: true });
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.use(createAuthMiddleware(verifyToken ?? (async () => null)));
  router.use((req, _res, next) => {
    if (
      [...new URL(req.originalUrl, 'http://localhost').searchParams.keys()]
        .length
    )
      throw invalid('query');
    if (!service)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'Companion storage is unavailable.',
      );
    next();
  });
  router.use(express.json({ limit: '4kb' }));
  function body(req, schema) {
    if (!req.is('application/json'))
      throw new Problem(
        415,
        'unsupported-media-type',
        'Unsupported media type',
        'Use application/json.',
      );
    if (!schemas[schema](req.body)) throw invalid('body');
    return req.body;
  }
  function publicId(req) {
    if (!uuidPattern.test(req.params.id)) throw invalid('id');
    return req.params.id;
  }
  router.get('/', async (req, res) =>
    res.json(await service.list(req.auth.userId)),
  );
  router.patch('/self', async (req, res) =>
    res.json(await service.save(req.auth.userId, body(req, 'self'))),
  );
  router.post('/scores', async (req, res) => {
    body(req, 'empty');
    res.json(await service.scores(req.auth.userId));
  });
  router.post('/:id/block', async (req, res) => {
    body(req, 'empty');
    await service.restrict(req.auth.userId, publicId(req), 'block');
    res.sendStatus(204);
  });
  router.post('/:id/report', async (req, res) => {
    const input = body(req, 'report');
    await service.restrict(
      req.auth.userId,
      publicId(req),
      'report',
      input.reason,
    );
    res.sendStatus(204);
  });
  router.use((_req, _res, next) =>
    next(
      new Problem(
        404,
        'not-found',
        'Not found',
        'The resource is unavailable.',
      ),
    ),
  );
  router.use((error, _req, _res, next) => {
    if (error?.type === 'entity.parse.failed') return next(invalid('body'));
    if (error?.type === 'entity.too.large')
      return next(
        new Problem(
          413,
          'payload-too-large',
          'Request too large',
          'The companion request is too large.',
        ),
      );
    next(error);
  });
  return router;
}
