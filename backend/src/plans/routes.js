import { mountReports } from '../reports/routes.js';
import express from 'express';
import { parseSession, SchemaValidationError } from '../contracts/validate.js';
import { Problem } from '../places.js';
import { ValidatorDependencyError } from '../validator/errors.js';

/** @param {{
 * reports?: Parameters<typeof mountReports>[2],
 * service?: ReturnType<typeof import('./service.js').createPlansService>,
 * verifyToken?: (token: string) => Promise<{ userId: string } | null>
 * }} options */
export function createPlansRouter({ service, verifyToken, reports } = {}) {
  const router = express.Router({
    mergeParams: true,
    caseSensitive: true,
    strict: true,
  });
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith('Bearer ') || !authorization.slice(7))
      throw new Problem(
        401,
        'unauthorized',
        'Unauthorized',
        'A valid Bearer token is required.',
      );
    if (!service || !verifyToken)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'The plan workflow is not configured.',
      );
    let auth;
    try {
      auth = await verifyToken(authorization.slice(7));
    } catch {
      auth = null;
    }
    if (!auth?.userId)
      throw new Problem(
        401,
        'unauthorized',
        'Unauthorized',
        'The token is invalid or has expired.',
      );
    res.locals.session = parseSession({
      userId: auth.userId,
      groupId: req.params.groupId,
    });
    const query = new URL(req.originalUrl, 'http://localhost').searchParams;
    if ([...query.keys()].length)
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        'Query parameters are not supported.',
        [...new Set(query.keys())].map((parameter) => ({
          parameter,
          detail: 'is not supported',
        })),
      );
    if (
      ['POST', 'PUT', 'PATCH'].includes(req.method) &&
      !req.is('application/json')
    )
      throw new Problem(
        415,
        'unsupported-media',
        'Unsupported media type',
        'Use application/json.',
      );
    next();
  });
  router.use(express.json({ limit: '256kb' }));
  if (reports) mountReports(router, service, reports);
  router.post('/runs', async (req, res) =>
    res.status(201).json(await service.openRun(req.body, res.locals.session)),
  );
  router.get('/', async (_req, res) =>
    res.json(await service.list(res.locals.session)),
  );
  router.post('/', async (req, res) =>
    res.status(201).json(
      await service.create(req.body, res.locals.session, {
        runId: req.get('X-Run-Id'),
      }),
    ),
  );
  router.post('/propose', async (req, res) => {
    const result = await service.propose(
      req.body,
      res.locals.session,
      req.get('X-Run-Id'),
    );
    res.status(result.draft ? 201 : 200).json(result);
  });
  router.get('/:id', async (req, res) =>
    res.json(await service.get(req.params.id, res.locals.session)),
  );
  router.patch('/:id/candidates', async (req, res) =>
    res.json(
      await service.updateCandidates(
        req.params.id,
        req.body,
        res.locals.session,
      ),
    ),
  );
  router.post('/:id/confirm', async (req, res) =>
    res.json(
      await service.confirm(req.params.id, req.body, res.locals.session),
    ),
  );
  router.post('/:id/reopen', async (req, res) =>
    res.json(await service.reopen(req.params.id, req.body, res.locals.session)),
  );
  router.put('/:id/schedule', async (req, res) =>
    res.json(
      await service.updateSchedule(req.params.id, req.body, res.locals.session),
    ),
  );
  router.put('/:id/shared', async (req, res) =>
    res.json(
      await service.updateShared(req.params.id, req.body, res.locals.session),
    ),
  );
  router.post('/:id/save', async (req, res) =>
    res.json(await service.save(req.params.id, req.body, res.locals.session)),
  );
  router.post('/:id/generate', async (req, res) =>
    res.json(
      await service.generate(req.params.id, req.body, res.locals.session),
    ),
  );
  router.use((_req, _res, next) =>
    next(
      new Problem(404, 'not-found', 'Not found', 'The plan is unavailable.'),
    ),
  );
  router.use((error, _req, _res, next) => {
    if (error.code === 'GROUP_ACCESS_DENIED')
      return next(
        new Problem(404, 'not-found', 'Not found', 'The plan is unavailable.'),
      );
    if (error instanceof SchemaValidationError)
      return next(
        new Problem(
          400,
          'validation',
          'Invalid request',
          'The request is invalid.',
          error.issues.map(({ path, keyword }) => ({
            pointer: path,
            detail: keyword,
          })),
        ),
      );
    if (error.type === 'entity.parse.failed')
      return next(
        new Problem(
          400,
          'validation',
          'Invalid request',
          'The request body is invalid JSON.',
          [{ pointer: '/', detail: 'must be valid JSON' }],
        ),
      );
    if (error.type === 'entity.too.large')
      return next(
        new Problem(
          413,
          'content-too-large',
          'Content too large',
          'The JSON body exceeds 256 KiB.',
        ),
      );
    if (error instanceof ValidatorDependencyError)
      return next(
        new Problem(
          503,
          'unavailable',
          'Unavailable',
          'Plan processing is temporarily unavailable.',
        ),
      );
    next(error);
  });
  return router;
}
