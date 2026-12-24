# Posts

The signed-in community feed is separate from the planner. It uses Bearer
authentication and the [backend role lookup](roles.md) for every operation.
All responses use `Cache-Control: no-store`. There are no group selectors,
query parameters, paging or anonymous reads.

| Request                  | Role               | Success                                                 |
| ------------------------ | ------------------ | ------------------------------------------------------- |
| GET /posts               | Any signed-in role | 200 JSON with `role` and `posts`, newest first          |
| POST /posts/moments      | member             | 201 JSON `{id}`, immediately published                  |
| POST /posts/promotions   | business           | 201 JSON `{id}`, pending                                |
| PUT /posts/:id/approval  | admin              | 204, publishes a pending promotion from another account |
| PUT /posts/:id/like      | Any signed-in role | 204, like once                                          |
| DELETE /posts/:id/like   | Any signed-in role | 204, remove like if present                             |
| POST /posts/:id/comments | Any signed-in role | 204, append a comment                                   |

POST accepts only JSON `{text}`, nonblank plain text without NUL. Maximum
2,000 characters for a post, 500 for a comment, before trimming. Each POST
creates a new entry. PUT and DELETE have no required body. Likes are idempotent.
Approval is a single transition. Repeating approval returns 404.

Each post has a UUID `id`, `kind` (moment or promotion), `status` (pending or
published), `text`, ISO `createdAt`, viewer flags `mine` and `liked`, integer
`likeCount` and oldest-first `comments` containing only text and createdAt.
Pending posts appear only to the author and reviewing admins. They cannot
receive likes or comments, even from the author. Author and reviewer IDs are
private. Content is displayed as text. No tool, catalogue or agent reads it.

Errors use application/problem+json. Invalid input or query 400, missing or
invalid token 401, wrong role 403 (including business self-approval), unknown
or unavailable target 404, payload above 16 KiB 413, non-JSON POST 415,
unavailable database or role 503. Apply `20261223030000_posts.sql` after the
account role migration. Tables are backend-only with RLS enabled.
