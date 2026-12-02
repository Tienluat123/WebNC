import { Problem } from '../errors.js';

/**
 * Creates an Express middleware that requires a valid Bearer JWT.
 * On success, attaches `req.auth = { userId }` and calls next().
 * On failure, passes a 401 Problem to next(err).
 *
 * @param {(token: string) => Promise<{ userId: string } | null>} verifyToken
 *   Returns { userId } for a valid token, null for an invalid/expired one.
 *   Any thrown error is treated as an invalid token.
 */
export function createAuthMiddleware(verifyToken) {
  if (typeof verifyToken !== 'function')
    throw new Error('verifyToken must be a function');

  return async function requireAuth(req, _res, next) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return next(
        new Problem(
          401,
          'unauthorized',
          'Unauthorized',
          'A valid Bearer token is required.',
        ),
      );
    }
    const token = header.slice(7);
    const auth = await verifyToken(token).catch(() => null);
    if (!auth || typeof auth.userId !== 'string' || !auth.userId) {
      return next(
        new Problem(
          401,
          'unauthorized',
          'Unauthorized',
          'The token is invalid or has expired.',
        ),
      );
    }
    req.auth = { userId: auth.userId };
    next();
  };
}

/**
 * Creates a verifyToken function backed by a Supabase client.
 * Used in production (B6); requires @supabase/supabase-js to be installed.
 *
 * @param {{ auth: { getUser(token: string): Promise<{ data: { user: { id: string } | null }, error: unknown }> } }} supabaseClient
 */
export function createSupabaseVerifier(supabaseClient) {
  return async function verifyToken(token) {
    const { data, error } = await supabaseClient.auth.getUser(token);
    if (error || !data?.user?.id) return null;
    return { userId: data.user.id };
  };
}
