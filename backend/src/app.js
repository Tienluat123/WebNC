import express from 'express';
import { createPlacesService, createGetPlace, Problem } from './places.js';
import { createAuthMiddleware } from './auth/middleware.js';

export function createApp(options) {
  const listPlaces = createPlacesService(options);
  const getPlace = createGetPlace(options);
  const requireAuth = options.verifyToken
    ? createAuthMiddleware(options.verifyToken)
    : null;
  const app = express();
  app.disable('x-powered-by');
  app.enable('case sensitive routing');
  app.enable('strict routing');
  app.get('/places', async (req, res) => {
    // URLSearchParams preserves duplicate names and does not interpret bracket notation.
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    res.set('Cache-Control', 'no-store').json(await listPlaces(params));
  });
  app.get('/places/:id', async (req, res) => {
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    const unknownParams = [...new Set(params.keys())].sort();
    if (unknownParams.length > 0)
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        `${unknownParams.length} query parameter${unknownParams.length === 1 ? ' is' : 's are'} invalid.`,
        unknownParams.map((parameter) => ({ parameter, detail: 'is not a supported query parameter' })),
      );
    res.set('Cache-Control', 'no-store').json(await getPlace(req.params.id));
  });
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const problem =
      err instanceof Problem
        ? err.body
        : {
            type: '/problems/internal',
            title: 'Internal error',
            status: 500,
            detail: 'The request could not be completed.',
          };
    res
      .set('Cache-Control', 'no-store')
      .status(problem.status)
      .type('application/problem+json')
      .json(problem);
  });
  return app;
}
