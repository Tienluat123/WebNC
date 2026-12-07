const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {
  /** @param {string} code @param {string} message @param {number} status */
  constructor(code, message, status = 401) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}

/** @param {unknown} value */
export function parseCredentials(value) {
  if (!value || typeof value !== 'object') {
    throw new AuthError(
      'INVALID_CREDENTIALS',
      'Email and password are required.',
      400,
    );
  }
  const { email, password } =
    /** @type {{ email?: unknown, password?: unknown }} */ (value);
  if (
    typeof email !== 'string' ||
    !EMAIL.test(email) ||
    typeof password !== 'string' ||
    password.length < 6 ||
    password.length > 128
  ) {
    throw new AuthError(
      'INVALID_CREDENTIALS',
      'Email or password does not meet the required format.',
      400,
    );
  }
  return { email, password };
}

/** @param {unknown} value */
function authResponse(value) {
  if (!value || typeof value !== 'object') {
    throw new AuthError(
      'AUTH_PROVIDER_INVALID',
      'The authentication provider returned an invalid response.',
      502,
    );
  }
  return value;
}

/** @param {{ url: string, anonKey: string, fetchImpl?: typeof fetch }} options */
export function createSupabaseAuth({ url, anonKey, fetchImpl = fetch }) {
  if (!url || !anonKey || anonKey.includes('service_role')) {
    throw new AuthError(
      'AUTH_NOT_CONFIGURED',
      'Supabase Auth is not configured.',
      503,
    );
  }
  const baseUrl = url.replace(/\/$/, '');

  async function request(path, init = {}) {
    const headers = new Headers(init.headers);
    headers.set('apikey', anonKey);
    headers.set('Content-Type', 'application/json');
    const response = await fetchImpl(`${baseUrl}/auth/v1${path}`, {
      ...init,
      headers,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const invalid =
        response.status === 400 ||
        response.status === 401 ||
        response.status === 422;
      throw new AuthError(
        invalid ? 'AUTH_INVALID' : 'AUTH_PROVIDER_ERROR',
        'Authentication could not be completed.',
        invalid ? 401 : 502,
      );
    }
    return authResponse(body);
  }

  return {
    async signUp(credentials) {
      return request('/signup', {
        method: 'POST',
        body: JSON.stringify(parseCredentials(credentials)),
      });
    },
    async signIn(credentials) {
      return request('/token?grant_type=password', {
        method: 'POST',
        body: JSON.stringify(parseCredentials(credentials)),
      });
    },
    async getUser(accessToken) {
      if (typeof accessToken !== 'string' || accessToken.length < 20) {
        throw new AuthError(
          'AUTH_REQUIRED',
          'A valid bearer token is required.',
          401,
        );
      }
      return request('/user', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    },
    async signOut(accessToken) {
      if (typeof accessToken !== 'string' || accessToken.length < 20) {
        throw new AuthError(
          'AUTH_REQUIRED',
          'A valid bearer token is required.',
          401,
        );
      }
      await request('/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return { signedOut: true };
    },
  };
}

/** @param {import('express').Request} req */
export function bearerToken(req) {
  const value = req.get('authorization') || '';
  const match = value.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    throw new AuthError('AUTH_REQUIRED', 'A bearer token is required.', 401);
  }
  return match[1];
}
