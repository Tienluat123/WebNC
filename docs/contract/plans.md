# Confirmation and Save API

Plan drafts are owner-private until Save. All routes require a Supabase bearer
token. The current backend store is in memory; a deployment must replace it
with durable Supabase-backed storage before relying on restart persistence.

## Flow

1. `POST /plans/drafts` creates an owner-private candidate review. The request
   contains `groupId` and 8–12 checked `candidates`.
2. `PATCH /plans/drafts/:draftId/candidates` records `pinnedPlaceIds` and
   `removedPlaceIds`.
3. `POST /plans/drafts/:draftId/candidates/confirm` requires one or more
   `confirmedPlaceIds` and moves the draft to `schedule-review`.
4. `PUT /plans/drafts/:draftId/schedule` accepts a manually edited `plan`,
   recalculates cost and runs validation for review.
5. `POST /plans/drafts/:draftId/save` validates and recalculates once more. A
   valid first Save returns `201`; repeating the same Save returns `200` with
   `duplicate: true`. A different second plan returns `409` and is not saved.

`GET /plans/drafts/:draftId` is limited to the draft owner. `GET /plans/:planId`
is available only after Save and requires group membership. Invalid Save plans
return `422` with the validator rule details; no plan is shared before a valid
Save.
