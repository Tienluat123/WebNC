# Backend account roles

PA5 defines `member`, `business` and `admin` in the private `profiles.role` column.
Existing and new profile rows default to `member`. An authenticated account with
no profile row also has the member role; any stored value outside the enum is an
unavailable dependency, never an implicit admin or member grant.

`requireRole(allowedRoles, loadRole)` runs after the existing Bearer authentication
middleware. It obtains the user only from verified `req.auth.userId`, reads the
role from the backend store on every request, and accepts only explicit enum
values. It never trusts JWT user metadata, body/query selectors or role headers.
There is no implicit hierarchy: a member-only route does not admit a business or
admin unless its allowlist includes that role.

- No verified identity: 401 `/problems/unauthorized`, without looking up a role.
- Valid identity, disallowed role: 403 `/problems/forbidden`.
- Failed lookup or invalid stored role: redacted 503 `/problems/unavailable`.
- Responses use `Cache-Control: no-store` and the existing problem JSON shape.
- Successful middleware puts the verified role in `res.locals.role`.

Example for a later dashboard route (no dashboard endpoint is added by this task):

```js
app.get(
  '/admin/example',
  requireAuth,
  requireRole(['admin'], (userId) => profilesStore.getRole(userId)),
  handler,
);
```

Profiles still expose interests through the existing API. `PATCH /profile` and
group/member edits do not assign roles. The migration revokes all direct profile
table privileges from browser roles and removes the old profile write policy,
including INSERT access that could otherwise create an admin profile. Express's
backend DB role continues to update interests without changing an existing role.
Only a trusted database operator provisions business/admin roles; no public
role-change endpoint is provided. Roles are not sent to the planning model.

## Grading access

The required set is two member accounts in the same group, one business and one
admin, with dedicated passwords. Verify all four on the live website after the
migration and deployment; local role tests do not prove those sign-ins work.

`ACCESS.md` at the repository root contains the private credentials, website,
role labels and shared-group instructions for grading. It is ignored by Git and
Prettier and must never be committed or printed in chat. Include it only in the
private submission ZIP, as required by the PA5 plan. Do not invent credentials or
claim that unverified accounts are ready.

## Verification (23 December 2026)

The test suite failed to load before the role middleware existed, then all five
HTTP/configuration cases passed. Full `npm run check` on a clean source copy
passed: 329/329 tests, lint, format, types and build. That branch includes #37;
the separate #38 PR is not part of that count. The original checkout's ignored
IDE hook fails ESLint; localhost tests require sandbox permission.

A disposable PostgreSQL 14.20 instance applied the profile and role migrations
after reproducing the old browser grants. The actual profile SQL adapter returned
member for a missing row, created member profiles by default, preserved an
operator-assigned admin role when updating interests and rejected invalid enum
values. A synthetic HTTP request could not promote itself through metadata,
headers or `PATCH /profile`; the role-guarded probe returned 403 until the trusted
DB operator assigned admin, then 200. Both browser roles lost SELECT, INSERT,
UPDATE and DELETE access, and direct role writes were refused.

`git check-ignore` and Prettier file-info confirmed `ACCESS.md` is ignored;
`git ls-files ACCESS.md` returned no tracked file. The local private template has
no verified credentials. No cloud migration, account creation, role assignment or
live sign-in was performed.
