import { randomUUID } from 'node:crypto';
import express from 'express';
import Ajv from 'ajv';
import { ACCOUNT_ROLES, requireRole } from '../auth/roles.js';
import { Problem } from '../errors.js';
import { postInput, commentInput, postId } from './schemas.js';

const ajv = new Ajv();
const validPost = ajv.compile(postInput);
const validComment = ajv.compile(commentInput);
const validId = ajv.compile(postId);
const missing = () =>
  new Problem(404, 'not-found', 'Not found', 'The post is unavailable.');
const invalid = () =>
  new Problem(400, 'validation', 'Invalid request', 'Invalid post request.');
function readText(req, validate) {
  if (!validate(req.body) || !req.body.text.trim()) throw invalid();
  return req.body.text.trim();
}
function changed(res, ok) {
  if (!ok) throw missing();
  res.status(204).end();
}

/** @param {import('./types.ts').PostsStore} store
 * @param {(id:string)=>Promise<unknown>} loadRole */
export function postsRouter(store, loadRole) {
  const router = express.Router({ strict: true, caseSensitive: true });
  const roles = (...allowed) => requireRole(allowed, loadRole);
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (Object.keys(req.query).length) throw invalid();
    if (req.method === 'POST' && !req.is('application/json'))
      throw new Problem(
        415,
        'unsupported-media',
        'Unsupported media type',
        'Use application/json.',
      );
    next();
  });
  router.use(express.json({ limit: '16kb' }));
  router.use((err, _req, _res, next) => {
    if (err.type === 'entity.parse.failed') return next(invalid());
    if (err.type === 'entity.too.large')
      return next(
        new Problem(
          413,
          'content-too-large',
          'Content too large',
          'The request exceeds 16 KiB.',
        ),
      );
    next(err);
  });
  router.param('id', (_req, _res, next, id) =>
    next(validId(id) ? undefined : missing()),
  );
  router.get('/', roles(...ACCOUNT_ROLES), async (req, res) => {
    const role = res.locals.role;
    const rows = await store.list(req.auth.userId, role === 'admin');
    const posts = rows.map(
      ({
        id,
        kind,
        status,
        text,
        createdAt,
        mine,
        liked,
        likeCount,
        comments,
      }) => ({
        id,
        kind,
        status,
        text,
        createdAt,
        mine,
        liked,
        likeCount,
        comments: comments.map((c) => ({
          text: c.text,
          createdAt: c.createdAt,
        })),
      }),
    );
    res.json({ role, posts });
  });
  function create(kind) {
    return async (req, res) => {
      const id = randomUUID();
      await store.insert({
        id,
        authorId: req.auth.userId,
        kind,
        text: readText(req, validPost),
        status: kind === 'moment' ? 'published' : 'pending',
      });
      res.status(201).json({ id });
    };
  }
  router.post('/moments', roles('member'), create('moment'));
  router.post('/promotions', roles('business'), create('promotion'));
  router.put('/:id/approval', roles('admin'), async (req, res) => {
    changed(res, await store.approve(req.params.id, req.auth.userId));
  });
  router.post('/:id/comments', roles(...ACCOUNT_ROLES), async (req, res) => {
    changed(
      res,
      await store.comment(
        req.params.id,
        req.auth.userId,
        readText(req, validComment),
      ),
    );
  });
  const like = async (req, res) =>
    changed(
      res,
      await store.like(req.params.id, req.auth.userId, req.method === 'PUT'),
    );
  router.put('/:id/like', roles(...ACCOUNT_ROLES), like);
  router.delete('/:id/like', roles(...ACCOUNT_ROLES), like);
  router.use((_req, _res, next) => next(missing()));
  return router;
}
