import { Problem } from '../errors.js';

export const ACCOUNT_ROLES = Object.freeze(['member', 'business', 'admin']);

/** Compose after Bearer authentication. The lookup must read trusted backend storage.
 * @param {string[]} allowedRoles
 * @param {(userId: string) => Promise<unknown>} loadRole */
export function requireRole(allowedRoles, loadRole) {
  if (
    !Array.isArray(allowedRoles) ||
    !allowedRoles.length ||
    !allowedRoles.every((role) => ACCOUNT_ROLES.includes(role)) ||
    typeof loadRole !== 'function'
  )
    throw new TypeError(
      'A known role allowlist and trusted role lookup are required.',
    );
  const allowed = new Set(allowedRoles);
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (typeof req.auth?.userId !== 'string' || !req.auth.userId)
      return next(
        new Problem(
          401,
          'unauthorized',
          'Unauthorized',
          'A verified identity is required.',
        ),
      );
    let role;
    try {
      role = await loadRole(req.auth.userId);
    } catch {
      return next(
        new Problem(
          503,
          'unavailable',
          'Unavailable',
          'Account permissions are temporarily unavailable.',
        ),
      );
    }
    if (typeof role !== 'string' || !ACCOUNT_ROLES.includes(role))
      return next(
        new Problem(
          503,
          'unavailable',
          'Unavailable',
          'Account permissions are temporarily unavailable.',
        ),
      );
    if (!allowed.has(role))
      return next(
        new Problem(
          403,
          'forbidden',
          'Forbidden',
          'This account role is not permitted.',
        ),
      );
    res.locals.role = role;
    next();
  };
}
