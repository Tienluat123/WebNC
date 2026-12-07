# Supabase Auth API

The backend uses Supabase Auth as the identity provider. Configure
`SUPABASE_URL` and `SUPABASE_ANON_KEY`; the backend never accepts or stores a
password and never uses a service-role key.

## `POST /auth/signup`

Request JSON:

```json
{ "email": "traveler@example.com", "password": "a-password" }
```

The backend validates the shape and forwards credentials to Supabase Auth. It
returns the provider session response with status `201`; provider failures are
redacted to a structured `application/problem+json` response.

## `POST /auth/signin`

Accepts the same request shape and returns the provider token response with
status `200`. The client sends the returned access token as
`Authorization: Bearer <token>`.

## `GET /auth/me`

Requires a bearer token. The backend validates it with Supabase Auth and returns
only the authenticated user's id, email and creation timestamp. Invalid or
missing tokens return `401`.

## `POST /auth/signout`

Requires a bearer token and revokes the Supabase session. It returns
`{"signedOut":true}` on success.

When Supabase configuration is absent, auth routes return `503`. `GET /places`
remains public and does not use authentication, matching the adopted public
catalogue policy.
