import { postsRouter } from './posts/routes.js';
import express from 'express';
import { createPlansRouter } from './plans/routes.js';
import { createPlacesService, createGetPlace, Problem } from './places.js';
import { createAuthMiddleware } from './auth/middleware.js';
import { createGroupsService } from './groups/service.js';
import { createPlacesActivityService } from './places/activity-service.js';
import {
  parseToolArgs,
  parseToolResult,
  SchemaValidationError,
} from './contracts/validate.js';
import { DataReaderError } from './data/reader.js';
import { createProfilesService } from './profile/service.js';
import { createObservabilityRouter } from './observability/routes.js';
import { createCompanionsRouter } from './companions/routes.js';

export function createApp(options) {
  const listPlaces = createPlacesService(options);
  const getPlace = createGetPlace(options);
  const requireAuth = options.verifyToken
    ? createAuthMiddleware(options.verifyToken)
    : null;
  const groups = options.groupsStore
    ? createGroupsService({
        store: options.groupsStore,
        getDefaultInterests: (userId) =>
          options.profilesStore?.getInterests(userId) ?? Promise.resolve([]),
      })
    : null;
  const profiles = options.profilesStore
    ? createProfilesService({ store: options.profilesStore })
    : null;
  const placesActivity = options.placesStore
    ? createPlacesActivityService({
        store: options.placesStore,
        loadCatalogue: options.loadCatalogue,
      })
    : null;
  const app = express();
  app.disable('x-powered-by');
  app.enable('case sensitive routing');
  app.enable('strict routing');
  app.use(
    '/admin/observability',
    createObservabilityRouter(options.observability),
  );
  app.use('/groups/:groupId/plans', createPlansRouter(options.planner));
  app.use('/companions', createCompanionsRouter(options.companions));
  if (requireAuth && options.postsStore && options.profilesStore) {
    app.use(
      '/posts',
      requireAuth,
      postsRouter(options.postsStore, (id) =>
        options.profilesStore.getRole(id),
      ),
    );
  }
  app.use(express.json());
  app.get('/health', (_req, res) =>
    res.set('Cache-Control', 'no-store').json({ status: 'ok' }),
  );
  app.get('/weather', async (req, res) => {
    const query = new URL(req.originalUrl, 'http://localhost').searchParams;
    const keys = [...new Set(query.keys())];
    const errors = [];
    for (const key of keys) {
      if (key !== 'date')
        errors.push({ parameter: key, detail: 'is not supported' });
      else if (query.getAll(key).length !== 1)
        errors.push({ parameter: key, detail: 'must occur exactly once' });
    }
    const date = query.get('date');
    if (keys.length === 0)
      errors.push({ parameter: 'date', detail: 'is required' });
    else if (date === null)
      errors.push({ parameter: 'date', detail: 'is required' });
    if (date !== null) {
      try {
        parseToolArgs('get_weather', { date });
      } catch (error) {
        if (error instanceof SchemaValidationError)
          errors.push({
            parameter: 'date',
            detail: 'must be a real YYYY-MM-DD date',
          });
        else throw error;
      }
    }
    if (errors.length)
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        'The weather date is invalid.',
        errors,
      );
    const reader = options.weatherReader;
    if (!reader)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'Weather data is unavailable.',
      );
    try {
      const weather = await reader.getWeather(date);
      res
        .set('Cache-Control', 'no-store')
        .json(parseToolResult('get_weather', weather));
    } catch (error) {
      if (
        error instanceof DataReaderError &&
        error.code === 'WEATHER_NOT_FOUND'
      )
        throw new Problem(
          404,
          'not-found',
          'Not found',
          'Weather data is unavailable for this date.',
        );
      throw error;
    }
  });
  app.get('/version', (req, res) => {
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    if ([...params.keys()].length)
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        'Query parameters are not supported.',
        [...new Set(params.keys())].map((parameter) => ({
          parameter,
          detail: 'is not supported',
        })),
      );
    res
      .set('Cache-Control', 'no-store')
      .json({ commit: options.runtimeCommit || 'unknown' });
  });
  app.get('/places', async (req, res) => {
    // URLSearchParams preserves duplicate names and does not interpret bracket notation.
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    res.set('Cache-Control', 'no-store').json(await listPlaces(params));
  });
  if (placesActivity && requireAuth) {
    app.get('/places/mine', requireAuth, async (req, res) => {
      res
        .set('Cache-Control', 'no-store')
        .json(await placesActivity.listMine({ userId: req.auth.userId }));
    });
    app.get('/places/:id/activity', requireAuth, async (req, res) => {
      res.set('Cache-Control', 'no-store').json(
        await placesActivity.getStatus({
          userId: req.auth.userId,
          placeId: req.params.id,
        }),
      );
    });
    app.post('/places/:id/want-to-go', requireAuth, async (req, res) => {
      res.set('Cache-Control', 'no-store').json(
        await placesActivity.addWantToGo({
          userId: req.auth.userId,
          placeId: req.params.id,
        }),
      );
    });
    app.delete('/places/:id/want-to-go', requireAuth, async (req, res) => {
      res.set('Cache-Control', 'no-store').json(
        await placesActivity.removeWantToGo({
          userId: req.auth.userId,
          placeId: req.params.id,
        }),
      );
    });
    app.post('/places/:id/check-in', requireAuth, async (req, res) => {
      res
        .status(201)
        .set('Cache-Control', 'no-store')
        .json(
          await placesActivity.checkIn({
            userId: req.auth.userId,
            placeId: req.params.id,
          }),
        );
    });
    app.post('/places/:id/reviews', requireAuth, async (req, res) => {
      res
        .status(201)
        .set('Cache-Control', 'no-store')
        .json(
          await placesActivity.createReview({
            userId: req.auth.userId,
            placeId: req.params.id,
            rating: req.body?.rating,
            text: req.body?.text,
          }),
        );
    });
    app.patch('/places/:id/reviews', requireAuth, async (req, res) => {
      res.set('Cache-Control', 'no-store').json(
        await placesActivity.updateReview({
          userId: req.auth.userId,
          placeId: req.params.id,
          rating: req.body?.rating,
          text: req.body?.text,
        }),
      );
    });
  }
  app.get('/places/:id', async (req, res) => {
    const params = new URL(req.originalUrl, 'http://localhost').searchParams;
    const unknownParams = [...new Set(params.keys())].sort();
    if (unknownParams.length > 0)
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        `${unknownParams.length} query parameter${unknownParams.length === 1 ? ' is' : 's are'} invalid.`,
        unknownParams.map((parameter) => ({
          parameter,
          detail: 'is not a supported query parameter',
        })),
      );
    res.set('Cache-Control', 'no-store').json(await getPlace(req.params.id));
  });
  app.get('/places/:from/travel-time/:to', async (req, res) => {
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
    try {
      parseToolArgs('get_travel_time', {
        fromPlaceId: req.params.from,
        toPlaceId: req.params.to,
      });
    } catch (error) {
      if (!(error instanceof SchemaValidationError)) throw error;
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        'Place IDs are invalid.',
        [
          {
            parameter: 'placeId',
            detail:
              'must be 1–64 ASCII letters, digits, underscores or hyphens',
          },
        ],
      );
    }
    if (!options.getTravelTime)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'Travel times are unavailable.',
      );
    let minutes;
    try {
      await getPlace(req.params.from);
      await getPlace(req.params.to);
      minutes = await options.getTravelTime(req.params.from, req.params.to);
    } catch (error) {
      if (error?.code === 'TRAVEL_TIME_NOT_FOUND')
        throw new Problem(
          404,
          'not-found',
          'Not found',
          'The travel-time pair is unavailable.',
        );
      throw error;
    }
    if (!Number.isSafeInteger(minutes) || minutes < 0)
      throw new Error('Invalid travel time');
    res.set('Cache-Control', 'no-store').json({ minutes });
  });
  if (profiles && requireAuth) {
    app.get('/profile', requireAuth, async (req, res) => {
      const result = await profiles.getProfile({ userId: req.auth.userId });
      res.set('Cache-Control', 'no-store').json(result);
    });
    app.patch('/profile', requireAuth, async (req, res) => {
      const result = await profiles.updateProfile({
        userId: req.auth.userId,
        interests: req.body?.interests,
      });
      res.set('Cache-Control', 'no-store').json(result);
    });
  }

  if (groups && requireAuth) {
    app.post('/groups', requireAuth, async (req, res) => {
      const view = await groups.createGroup({
        userId: req.auth.userId,
        totalBudgetVnd: req.body?.totalBudgetVnd,
        capVnd: req.body?.capVnd,
      });
      res.status(201).set('Cache-Control', 'no-store').json(view);
    });

    app.get('/groups', requireAuth, async (req, res) => {
      const view = await groups.listGroups({ userId: req.auth.userId });
      res.set('Cache-Control', 'no-store').json(view);
    });

    app.get('/groups/:groupId', requireAuth, async (req, res) => {
      const view = await groups.getGroup({
        userId: req.auth.userId,
        groupId: req.params.groupId,
      });
      res.set('Cache-Control', 'no-store').json(view);
    });

    app.post('/groups/:groupId/join', requireAuth, async (req, res) => {
      const view = await groups.joinGroup({
        userId: req.auth.userId,
        groupId: req.params.groupId,
        inviteToken: req.body?.inviteToken,
      });
      res.set('Cache-Control', 'no-store').json(view);
    });

    app.patch(
      '/groups/:groupId/members/:userId/cap',
      requireAuth,
      async (req, res) => {
        const result = await groups.updateCap({
          requesterId: req.auth.userId,
          groupId: req.params.groupId,
          targetUserId: req.params.userId,
          capVnd: req.body?.capVnd,
        });
        res.set('Cache-Control', 'no-store').json(result);
      },
    );

    app.patch(
      '/groups/:groupId/members/:userId/interests',
      requireAuth,
      async (req, res) => {
        const result = await groups.updateInterests({
          requesterId: req.auth.userId,
          groupId: req.params.groupId,
          targetUserId: req.params.userId,
          interests: req.body?.interests,
        });
        res.set('Cache-Control', 'no-store').json(result);
      },
    );
  }

  if (options.frontendDir) {
    app.use(
      express.static(options.frontendDir, { index: false, dotfiles: 'deny' }),
    );
    app.get('/', (_req, res) =>
      res
        .set('Cache-Control', 'no-cache')
        .sendFile('index.html', { root: options.frontendDir }),
    );
  }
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
