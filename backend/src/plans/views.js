/** @param {import('./types.ts').DraftRecord} record */
export function toPlanView(record) {
  const { id, revision, status, plan, cost, savedAt } = record;
  const run = record.runId ? { runId: record.runId } : {};
  if (status === 'saved')
    return structuredClone({
      id,
      ...run,
      revision,
      status,
      plan,
      cost,
      savedAt,
    });
  const {
    candidatePlaceIds,
    selectedPlaceIds,
    pinnedPlaceIds,
    validation,
    createdAt,
  } = record;
  return structuredClone({
    id,
    ...run,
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
