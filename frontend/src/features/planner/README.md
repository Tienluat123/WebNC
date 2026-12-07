# Planner UI — Luat's confirmations and editing flow

Open **Lập lịch** in the app. The page uses the existing plan API and does not
implement authentication, a model client, a money calculator or a database.

| File                                                    | Responsibility                                                                      |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `PlannerPage.tsx`                                       | Load public place metadata and render the server's workflow phase.                  |
| `usePlanner.ts`                                         | Call create/select/confirm/review/Save; prevent duplicate clicks and retain errors. |
| `CandidateReview.tsx`                                   | Select, remove and pin places; first user confirmation.                             |
| `ScheduleEditor.tsx`, `StopEditor.tsx`, `TimeField.tsx` | Edit dates, stops, times, items, members and quantities.                            |
| `SpendingReview.tsx`                                    | Display backend cost/violations; second confirmation through Save.                  |
| `SavedSchedule.tsx`                                     | Read-only saved schedule and spending.                                              |
| `../../api/plans.ts`                                    | Typed requests and schema-validated API responses.                                  |

Shared colors, controls and navigation live in `frontend/src/styles.css`.
Each feature keeps its layout in `places.css`, `groups.css` or `planner.css`
beside its page; navigation styles have one definition.

## Integration inputs

`App` accepts the following props; `PlannerPage` exposes the equivalent `session`
prop for direct embedding:

```tsx
<App
  plannerSession={{ userId, groupId, accessToken, memberRefs }}
  proposedPlaces={candidatePlaces}
  requestSchedule={async (confirmedDraft) => {
    // Ninh's integration: call the authenticated BACKEND agent and return Plan.
    return requestPlanFromBackend(confirmedDraft);
  }}
/>
```

- Nghi Van supplies the signed-in session, selected group and opaque member refs.
  The Groups tab now supplies this context to App after sign-in and group selection.
  No default user/token is supplied. Without them, the public candidate list is
  visible but Confirm is disabled.
- Ninh can supply 8–12 public proposed places and `requestSchedule`. This callback
  runs only after the backend confirms the candidate selection. Its returned plan
  goes through the existing review API, then the user reviews spending and presses
  Save. Provider keys and model calls remain in the backend.
- Without a scheduler callback, the confirmed page supports manual entry. An
  optional `initialPlan` presets that editor; it is not a generated itinerary.
- `GET /places/:id` supplies menu/unit prices through Nghi Van's detail endpoint.
  No missing menu/price data is invented. The integration branch includes this
  endpoint and the class dataset, including one-item menus and overnight hours.
- App reads `?plan=<id>` on mount for opening an existing draft/saved plan in the
  selected group. The backend decides access. User/group changes reset private UI
  state; changing tabs preserves it. The planner does not persist tokens itself; the Groups tab uses Supabase Auth session storage.

## Review and Save

Editing a reviewed plan hides stale spending and disables Save. **Xem lại lịch
và chi phí** sends the edited plan to the backend and displays its returned cost
and violations. Invalid results cannot be saved. A conflict or final validation
failure requires another review or explicit reload; it never displays a successful
Save before the backend returns `saved`. Reload discards unreviewed local edits.

Auth/group context, place details and PostgreSQL storage are wired in the
integration branch. The cost/agent module remains pending: review/Save returns
503 until the real backend cost function is injected. No test-only auth, cost,
store or scheduler is installed in the application.
Client HTTP tests are in `backend/test/contract/planner-client.test.js`; run the
normal `npm run check` commands. Node 22 runs that TypeScript client directly in
tests; `allowImportingTsExtensions` is enabled with the existing `noEmit` setting.
