import express from 'express';
import { createPlacesService, Problem } from './places.js';
import { AuthError, bearerToken } from './auth/index.js';
import { PlanError, createPlansService } from './plans/index.js';

function publicUser(user) {
  return { id: user.id, email: user.email, createdAt: user.created_at };
}

export function createApp(options) {
  const listPlaces = createPlacesService(options);
  const auth = options.auth;
  const plans = createPlansService({ reader: options.dataReader, auth });
  const app = express();
  app.disable('x-powered-by');
  app.enable('case sensitive routing');
  app.enable('strict routing');
  app.use(express.json({ limit: '16kb' }));
  const authRequired = () => {
    if (!auth) {
      throw new AuthError(
        'AUTH_NOT_CONFIGURED',
        'Supabase Auth is not configured.',
        503,
      );
    }
    return auth;
  };
  app.post('/auth/signup', async (req, res) => {
    res.status(201).json(await authRequired().signUp(req.body));
  });
  app.post('/auth/signin', async (req, res) => {
    res.json(await authRequired().signIn(req.body));
  });
  app.get('/auth/me', async (req, res) => {
    const user = await authRequired().getUser(bearerToken(req));
    res.json({ user: publicUser(user) });
  });
  app.post('/auth/signout', async (req, res) => {
    res.json(await authRequired().signOut(bearerToken(req)));
  });
  app.post('/plans/drafts', async (req, res) => {
    res.status(201).json(await plans.createDraft(req, req.body));
  });
  app.get('/plans/drafts/:draftId', async (req, res) => {
    res.json(await plans.getDraft(req, req.params.draftId));
  });
  app.patch('/plans/drafts/:draftId/candidates', async (req, res) => {
    res.json(await plans.updateCandidates(req, req.params.draftId, req.body));
  });
  app.post('/plans/drafts/:draftId/candidates/confirm', async (req, res) => {
    res.json(await plans.confirmCandidates(req, req.params.draftId, req.body));
  });
  app.put('/plans/drafts/:draftId/schedule', async (req, res) => {
    res.json(await plans.updateSchedule(req, req.params.draftId, req.body));
  });
  app.post('/plans/drafts/:draftId/save', async (req, res) => {
    const result = await plans.save(req, req.params.draftId, req.body);
    res.status(result.duplicate ? 200 : 201).json(result);
  });
  app.get('/plans/:planId', async (req, res) => {
    res.json(await plans.getSaved(req, req.params.planId));
  });
  app.get('/places', async (req, res) => {
    // URLSearchParams preserves duplicate names and does not interpret bracket notation.
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    res.set('Cache-Control', 'no-store').json(await listPlaces(params));
  });
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const problem =
      err instanceof Problem
        ? err.body
        : err instanceof AuthError
          ? {
              type: `/problems/${err.code.toLowerCase().replaceAll('_', '-')}`,
              title: 'Authentication error',
              status: err.status,
              detail: err.message,
            }
          : err instanceof PlanError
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
