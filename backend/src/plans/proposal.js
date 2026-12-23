import { runAgent } from '../agent/index.js';
import { createTools } from '../tools/index.js';
import { parseProposal } from '../contracts/proposal.js';
import { usableHours } from '../validator/opening-hours.js';
import { Problem } from '../places.js';

export const MAX_TRIP_DAYS = 7;
const DAY_MS = 86_400_000;

/** The dates a proposal covers: `date`, or `date` to `endDate` inclusive.
 * @param {{date: string, endDate?: string}} request */
export function tripDates(request) {
  const first = Date.parse(`${request.date}T00:00:00Z`);
  if (request.endDate === undefined) return [request.date];
  const last = Date.parse(`${request.endDate}T00:00:00Z`);
  const count = Math.round((last - first) / DAY_MS) + 1;
  if (count < 1 || count > MAX_TRIP_DAYS)
    throw new Problem(
      422,
      'plan-invalid',
      'Invalid request',
      `The end date must be the start date or up to ${MAX_TRIP_DAYS - 1} days after it.`,
    );
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * DAY_MS).toISOString().slice(0, 10),
  );
}

/** Places open during the day window on at least one trip date; those open on
 * more of the dates come first, so every day has places to choose from.
 * @param {import('../contracts/types.ts').DataReader} reader @param {import('./types.ts').ProposalRequest} request */
export async function eligibleCandidates(reader, request) {
  const weekdays = tripDates(request).map(
    (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7,
  );
  const openDays = (place) =>
    weekdays.filter((weekday) =>
      place.openingHours.some(
        (day) =>
          day.weekday === weekday &&
          day.intervals.some(
            (interval) =>
              interval.startMinute < request.endMinute &&
              interval.endMinute > request.startMinute,
          ),
      ),
    ).length;
  const eligible = (await reader.listPlaces())
    .filter(
      (place) =>
        place.checked === true &&
        Number.isSafeInteger(place.ticketPriceVnd) &&
        place.ticketPriceVnd >= 0 &&
        place.menu?.length >= 1 &&
        usableHours(place.openingHours) &&
        (!request.type || place.type === request.type) &&
        (!request.district || place.district === request.district) &&
        (!request.priceLevel || place.priceLevel === request.priceLevel) &&
        openDays(place) > 0,
    )
    .map((place) => ({ place, open: openDays(place) }))
    .sort((a, b) => b.open - a.open)
    .map(({ place }) => place);
  if (eligible.length < 8)
    throw new Problem(
      422,
      'plan-invalid',
      'Not enough candidates',
      'Fewer than eight checked places match these filters and day hours. Broaden the filters.',
    );
  // Bound model context while preserving type diversity in the code-driven
  // shortlist permitted by the brief. Public GET /places still returns all data.
  const buckets = [...new Set(eligible.map((place) => place.type))].map(
    (type) => eligible.filter((place) => place.type === type),
  );
  const shortlist = [];
  for (let index = 0; shortlist.length < 32; index++) {
    let added = false;
    for (const bucket of buckets)
      if (bucket[index] && shortlist.length < 32) {
        shortlist.push(bucket[index]);
        added = true;
      }
    if (!added) break;
  }
  return shortlist;
}

/** Read/scored proposals are separate from confirmation and exact scheduling.
 * @param {{reader: import('../contracts/types.ts').DataReader, computeCost: import('../validator/budget.js').ComputeCost, model: {generate:Function}, session: import('../contracts/types.ts').SessionContext, request: import('./types.ts').ProposalRequest, observe?: import('../observability/types.ts').Observe}} options */
export async function proposeCandidates({
  reader,
  computeCost,
  model,
  session,
  request,
  observe,
}) {
  if (request.startMinute >= request.endMinute)
    throw new Problem(
      422,
      'plan-invalid',
      'Invalid request',
      'Start time must precede end time.',
    );
  const eligible = await eligibleCandidates(reader, request);
  const tools = createTools({
    reader: { ...reader, listPlaces: async () => eligible },
    session,
    computeCost,
  });
  let result;
  try {
    result = await runAgent({
      tools,
      model,
      request,
      memberScoring: true,
      observe,
    });
  } catch {
    throw new Problem(
      503,
      'unavailable',
      'Unavailable',
      'Candidate generation is temporarily unavailable.',
    );
  }
  if (result.status === 'limited')
    return {
      proposal: null,
      state: null,
      warning:
        'AI đã đạt giới hạn. Chưa tạo danh sách mới; bạn có thể thử lại hoặc tự chọn trên bản đồ.',
    };
  const candidates = result.candidateReview?.map(
    ({ place, score, reason, memberScores, timeOfDay }) => ({
      placeId: place.id,
      score,
      reason,
      memberScores,
      timeOfDay,
    }),
  );
  const proposal = { request, candidates };
  try {
    parseProposal('proposal', proposal);
    const profile = result.toolLog.find(
      (entry) => entry.name === 'get_profile' && entry.result,
    )?.result;
    const members = new Set(profile?.members.map((member) => member.memberRef));
    if (
      !members.size ||
      candidates.some(
        (candidate) =>
          candidate.memberScores.length !== members.size ||
          new Set(candidate.memberScores.map((member) => member.memberRef))
            .size !== members.size ||
          candidate.memberScores.some(
            (member) => !members.has(member.memberRef),
          ),
      )
    )
      throw Error('Incomplete member scores');
  } catch {
    throw new Problem(
      502,
      'agent-result',
      'Invalid candidate review',
      'The model must return eight to twelve unique checked places with scores and reasons for every member and a day frame.',
    );
  }
  return { proposal, state: result.resume, warning: null };
}
