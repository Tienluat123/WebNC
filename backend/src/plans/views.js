/** @param {import('./types.ts').DraftRecord} record */
export function toPlanView(record) {
  const { id, revision, status, plan, cost, savedAt } = record;
  if (status === 'saved')
    return structuredClone({ id, revision, status, plan, cost, savedAt });
  const {
    candidatePlaceIds,
    selectedPlaceIds,
    pinnedPlaceIds,
    validation,
    createdAt,
  } = record;
  return structuredClone({
    id,
    revision,
    status,
    candidatePlaceIds,
    selectedPlaceIds,
    pinnedPlaceIds,
    plan,
    cost,
    validation,
    createdAt,
    savedAt,
    ...(record.proposal ? { proposal: record.proposal } : {}),
  });
}
