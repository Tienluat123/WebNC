# Planner UI — Luat's confirmations and editing flow

Open **Lập lịch** for the linked map and day timeline. In manual mode, select
8–12 public places on the map, keep/remove/pin them and confirm before building
the schedule. The AI form instead requests scored candidates from the backend;
confirming that proposal starts scheduling with the chosen places and pins.
Backend money calculations, authorization and final Save validation stay in Express.
The planner/map bundle loads on first opening the tab, then stays mounted so
switching tabs retains the current edits.

| File                                                                               | Responsibility                                                                       |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `PlannerPage.tsx`                                                                  | Load public place metadata and render the server's workflow phase.                   |
| `map/PlannerBoard.tsx`, `map/PlannerMap.tsx`                                       | Map/search/place inspector, mobile view switch and marker/route selection.           |
| `map/map-markers.ts`                                                               | Category icons, catalogue clustering and a chooser for overlapping locations.        |
| `map/MapPlaceCard.tsx`                                                             | Compact place information and the current proposal/day action directly on the map.   |
| `map/useMapExpansion.ts`                                                           | Expand the existing panel, manage modal focus/Escape and restore outside controls.   |
| `schedule/useTravelTimes.ts`                                                       | Read directed leg minutes from the backend matrix.                                   |
| `schedule/UnscheduledPlaces.tsx`                                                   | Show confirmed places absent from all days, with direct additions to the active day. |
| `usePlanner.ts`                                                                    | Call create/select/confirm/review/Save; prevent duplicate clicks and retain errors.  |
| `candidates/ProposalForm.tsx`                                                      | Collect the date, day window, start location and optional filters.                   |
| `candidates/CandidateReview.tsx`                                                   | Show overall/member scores and day frame; remove/pin and confirm.                    |
| `schedule/ScheduleEditor.tsx`, `schedule/StopEditor.tsx`, `schedule/TimeField.tsx` | Edit dates, stops, times, items, members and quantities.                             |
| `review/SpendingReview.tsx`                                                        | Display backend cost/violations.                                                     |
| `review/SaveBar.tsx`, `review/saveState.ts`                                        | Check button and second confirmation through Save, always in view.                   |
| `review/SavedSchedule.tsx`                                                         | Read-only saved schedule and spending.                                               |
| `../../api/plans.ts`                                                               | Typed requests and schema-validated API responses.                                   |

Shared colors, controls and navigation live in `frontend/src/styles.css`.
`PlannerPage.tsx` selects the current screen; `usePlanner.ts` owns API calls and
workflow state. Components are grouped by the part of that workflow they render:

```text
planner/
  PlannerPage.tsx
  usePlanner.ts
  candidates/  # Request, scored places and first confirmation
  map/         # Board, map, place card, markers and expansion hook
  schedule/    # Day/stop editing and travel-time hook
  review/      # Spending confirmation and saved schedule
  styles/      # CSS grouped by the same responsibilities
  README.md
```

`styles/index.css` is the single CSS entry. It imports workspace, map, candidate
and schedule rules, then `base.css` for the existing shared-control cascade.
Responsive rules stay with their corresponding component styles.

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
  visible; public proposals can be curated, but Confirm is disabled. The public
  proposal survives first sign-in. Logout/account/group changes clear private state.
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

## Map and timeline

The class adapter supplies optional `location`, `address` and suggested visit
duration through the public Places API. Missing coordinates produce no marker.
Street-level positions are shown as approximate; raw dataset files are unchanged.

Leaflet 1.9.4 loads standard OpenStreetMap tiles with visible attribution and normal
browser caching. There is no prefetch, offline tile download, location permission
or map API key. If tiles fail, show the failure while keeping the markers/list
usable. See [Leaflet](https://leafletjs.com/reference-1.9.4.html) and the
[OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

Select a marker or a card to focus the same place. After candidate confirmation,
add stops to the active day. Initial arrival time uses the previous departure
plus `GET /places/:from/travel-time/:to`; failed lookups never become zero.
Visit duration defaults to the catalogue suggestion or an editable 60 minutes.
The user can edit dates, start/end times, menu allocations and quantities.

Stop cards initially show only their time range and name beside the travel leg.
Open a card to edit its hours/menu or reorder/remove it; only one editor stays
open. The **Chưa xếp vào lịch** list contains selected places absent from every
day's stops. Adding from this list targets the active day and keeps the mobile
timeline visible. Removing the last occurrence of a place, or its day, returns
it to the list; a start location alone does not count as a scheduled visit.

Drag or use the up/down buttons to reorder stops. This preserves the entered
times and marks spending stale; the user must check timing and request another
review. Lines show stop order, not road routing. Mobile switches between
**Bản đồ** and **Lịch trình**; the saved plan keeps the same read-only map view.

Map navigation stays around the class HCMC catalogue (including Cu Chi and
Can Gio), with zoom limited to 9–19 and no repeated world copies. The reset button
frames the active day first, then selected places, or returns to central HCMC;
unselected catalogue outliers do not widen that view. Selected places remain on
the map when the search filter changes.

Unselected points share count bubbles in 64px map cells at the current zoom;
click a bubble to zoom in. Selected, pinned, focused and scheduled places stay
outside clusters. Icons identify each place type, and numbered selections keep a
small category badge. The **Chú thích** control explains their colors and states.
At maximum zoom, a cluster opens a place chooser. Markers at identical source
coordinates also offer this chooser, so every place remains selectable without
inventing offset coordinates. Clustering uses existing Leaflet with no plugin.

**Mở rộng bản đồ** fills the viewport with the existing map panel, search and
filters; it preserves the map center/zoom and selections. **Thu gọn** or Escape
restores the workspace and keyboard focus. The expanded panel locks background
scroll/navigation and includes a collapsible strip of selected places.
Selecting a point opens a compact overlay with ticket price, visit duration and
the proposal/current-day action. Address and menu details remain collapsible.
Scheduling failures appear inside the expanded card; retry uses the existing
backend travel lookup. Neither expansion nor quick selection bypasses either
confirmation or the backend review/Save gates.

## Review and Save

Editing a reviewed plan hides stale spending and disables Save. **Xem lại lịch
và chi phí** sends the edited plan to the backend and displays its returned cost
and violations. Invalid results cannot be saved. A conflict or final validation
failure requires another review or explicit reload; it never displays a successful
Save before the backend returns `saved`. Reload discards unreviewed local edits.

Auth/group context, place details, PostgreSQL storage and Ninh's cost/tools/agent
are wired in the integration branch. AI proposals auto-generate only after the
first backend confirmation. For manual candidates, **Tạo lịch
bằng AI** sends the current day windows to the authenticated generation endpoint;
it replaces the editor only when a new review/preview is returned. Limit warnings
stay red and a preview remains unreviewed. Both user confirmations and the final
backend Save validation remain mandatory. `GEMINI_API_KEY` is backend-only;
manual review/Save works without a model key. No test-only auth, cost, store or
scheduler is installed in the application.
Client HTTP tests are in `backend/test/contract/planner-client.test.js`; run the
normal `npm run check` commands. Node 22 runs that TypeScript client directly in
tests; `allowImportingTsExtensions` is enabled with the existing `noEmit` setting.
