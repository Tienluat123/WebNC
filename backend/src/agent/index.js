import { placeFrameWithinHours } from './schedule-frame.js';
import { withDeadline } from './deadline.js';
import { toolSchemas } from '../contracts/schemas.js';
import { parsePlan, parseToolArgs } from '../contracts/validate.js';
import { validationMetrics } from '../observability/metrics.js';

export const AGENT_DEFAULTS = Object.freeze({
  maxRepairRounds: 2,
  maxToolCalls: 12,
  timeoutMs: 90_000,
});

const CANDIDATE_TOOLS = new Set(['get_profile', 'search_places', 'get_menu']);

const PRIVATE_KEYS = new Set([
  'userId',
  'groupId',
  'ownerId',
  'memberId',
  'email',
  'displayName',
  'fullName',
]);

/** @param {unknown} value */
function assertNoPrivateFields(value) {
  if (!value || typeof value !== 'object') return;
  for (const [key, nested] of Object.entries(value)) {
    if (PRIVATE_KEYS.has(key)) {
      throw new AgentError(
        'PRIVATE_INPUT_REJECTED',
        'Private identity fields cannot be sent to the model.',
      );
    }
    assertNoPrivateFields(nested);
  }
}

/** @param {unknown} value */
function jsonFromText(value) {
  if (typeof value !== 'string') return null;
  const fenced = value.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : value.trim();
  for (const text of [candidate, escapeRawControls(candidate)]) {
    try {
      return JSON.parse(text);
    } catch {
      // Try the next reading.
    }
  }
  return null;
}

/** The model sometimes puts a raw line break or tab inside a JSON string.
 * Escape such characters inside strings only; nothing else is changed.
 * @param {string} text */
function escapeRawControls(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (inString && !escaped && char < ' ') {
      out += `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`;
      continue;
    }
    out += char;
    if (escaped) escaped = false;
    else if (char === '\\') escaped = inString;
    else if (char === '"') inString = !inString;
  }
  return out;
}

/** @param {unknown} value */
function planFromModel(value) {
  const parsed = typeof value === 'string' ? jsonFromText(value) : value;
  if (!parsed || typeof parsed !== 'object') return null;
  const candidate = 'plan' in parsed ? parsed.plan : parsed;
  try {
    return parsePlan(candidate);
  } catch {
    return null;
  }
}

/** @param {unknown} value */
function textFromModel(value) {
  if (!value || typeof value !== 'object') return '';
  if ('text' in value && typeof value.text === 'string') return value.text;
  if ('candidates' in value && Array.isArray(value.candidates)) {
    return value.candidates
      .flatMap((candidate) => candidate?.content?.parts || [])
      .filter((part) => typeof part?.text === 'string')
      .map((part) => part.text)
      .join('\n');
  }
  return '';
}

/** @param {unknown} value */
function functionCallsFromModel(value) {
  if (!value || typeof value !== 'object') return [];
  if ('functionCalls' in value && Array.isArray(value.functionCalls))
    return value.functionCalls;
  if ('candidates' in value && Array.isArray(value.candidates)) {
    return value.candidates
      .flatMap((candidate) => candidate?.content?.parts || [])
      .map((part) => part?.functionCall)
      .filter(Boolean);
  }
  return [];
}

/** @param {unknown} value */
function modelPartsFromResponse(value) {
  if (!value || typeof value !== 'object') return [];
  if ('candidates' in value && Array.isArray(value.candidates)) {
    return value.candidates[0]?.content?.parts || [];
  }
  return [];
}

/** @param {any} result @returns {import('../contracts/types.ts').PlaceSummary[]} */
function candidatePlaces(result) {
  if (!result || typeof result !== 'object' || !Array.isArray(result.places))
    return [];
  return /** @type {import('../contracts/types.ts').PlaceSummary[]} */ (
    result.places
  );
}

/** @param {string} text @param {import('../contracts/types.ts').PlaceSummary[]} places */
function candidateReviewFromModel(text, places) {
  const parsed = jsonFromText(text);
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray(parsed.candidates)
  )
    return null;
  const available = new Map(places.map((place) => [place.id, place]));
  const review = parsed.candidates.map((candidate) => ({
    place: available.get(candidate?.placeId),
    score: candidate?.score,
    reason: candidate?.reason,
    ...(candidate?.memberScores
      ? { memberScores: candidate.memberScores }
      : {}),
    ...(candidate?.timeOfDay ? { timeOfDay: candidate.timeOfDay } : {}),
  }));
  if (
    review.length < 8 ||
    review.length > 12 ||
    new Set(review.map(({ place }) => place?.id)).size !== review.length ||
    review.some(
      ({ place, score, reason }) =>
        !place ||
        !Number.isInteger(score) ||
        score < 0 ||
        score > 10 ||
        typeof reason !== 'string' ||
        reason.length === 0,
    )
  )
    return null;
  return review;
}

/** @param {string} code @param {string} message */
export class AgentError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AgentError';
    this.code = code;
  }
}

/** @param {number} now @param {number} deadline */
function limitWarning(now, deadline) {
  return now >= deadline
    ? 'Agent stopped after the 90-second time limit.'
    : 'Agent stopped after reaching the tool-call or repair limit.';
}

/** Read the stops the model chose in the first scheduling step: per day,
 * confirmed places with a positive visit. Returns null when nothing usable.
 * @param {string} text @param {Set<string>} allowed @param {number} maxPlaces
 * @returns {{date: string, stops: {placeId: string, startMinute: number, endMinute: number}[]}[] | null} */
function stopFrameFromModel(text, allowed, maxPlaces) {
  const parsed = jsonFromText(text);
  const days = Array.isArray(parsed) ? parsed : (parsed?.plan ?? parsed)?.days;
  if (!Array.isArray(days) || !days.length) return null;
  const kept = new Set();
  const frame = days.map((day) => ({
    date: typeof day?.date === 'string' ? day.date : '',
    stops: (Array.isArray(day?.stops) ? day.stops : []).filter((stop) => {
      if (
        !allowed.has(stop?.placeId) ||
        !Number.isInteger(stop.startMinute) ||
        !Number.isInteger(stop.endMinute) ||
        stop.endMinute <= stop.startMinute
      )
        return false;
      if (!kept.has(stop.placeId) && kept.size >= maxPlaces) return false;
      kept.add(stop.placeId);
      return true;
    }),
  }));
  return frame.every((day) => day.date && day.stops.length) ? frame : null;
}

/** @param {string} phase */
function systemPrompt(phase) {
  const common = [
    'You are the backend travel-planning agent.',
    'Use only the provided JSON tools for place, profile, menu, travel and weather data.',
    'Never invent a place, menu item, opening hour, travel time or weather value.',
    'Use holidays returned by get_weather as date context, but never infer a place is closed on a holiday without checked opening-hour data.',
    'Never request or output user IDs, group IDs, names or email addresses.',
    'Money is calculated only by compute_cost; do not calculate or provide totals yourself.',
    'All tool arguments must use the exact schemas provided.',
    'For get_profile, member is always "self": the backend resolves the group from the authenticated session, never from this argument.',
  ];
  if (phase === 'candidates') {
    return [
      ...common,
      'Collect candidate places with get_profile, search_places and get_menu only.',
      'Read get_profile first. Score each proposed place against every member using only opaque memberRef aliases, interests and checked data.',
      'For every candidate also include memberScores:[{memberRef,score,reason}] for every profile member, and timeOfDay:morning|afternoon|evening. Do not output an exact schedule before confirmation.',
      'The request covers one day, or every day from request.date to request.endDate when endDate is present. Propose places that together can fill every one of those days, and spread timeOfDay across the places.',
      'Stop after candidate collection. Do not build a final schedule yet.',
      'Return ONLY JSON in this exact shape: {"candidates":[{"placeId":"...","score":0,"reason":"...","memberScores":[{"memberRef":"...","score":0,"reason":"..."}],"timeOfDay":"morning"}]}.',
      'Include 8 to 12 candidates. Every candidate must have an integer score from 0 to 10 and a non-empty reason.',
      'Use only placeId, score, reason, memberScores and timeOfDay; do not output names, fitReason, markdown or extra keys.',
    ].join('\n');
  }
  return [
    ...common,
    'Build a plan only from the candidate places confirmed by the user. They are an allowed pool: include pins and choose a realistic subset that fits the day. Respect request.maxStops when supplied.',
    'Use standard adult tickets unless the request/profile explicitly establishes concession eligibility.',
    'Everyone goes to every stop: give every memberRef at least one item at every stop. Entry is a menu item of kind ticket (a free entry costs 0 VND); choose it where the menu has one. Spending is only the items chosen.',
    'Return the final plan as JSON matching the Plan schema, either directly or as {"plan": ...}.',
    'Plan shape, with exactly these keys and integer minutes after midnight: {"days":[{"date":"YYYY-MM-DD","startPlaceId":"...","startMinute":540,"endMinute":1080,"stops":[{"placeId":"...","startMinute":600,"endMinute":660,"items":[{"memberRef":"...","itemId":"...","quantity":1}]}]}]}.',
    'The backend calls compute_cost and validate_plan after your Plan JSON. Do not duplicate these calls; use returned validation violations to repair.',
    'Reuse profile and place tool results already in the conversation. Read only missing menus, travel times and weather through tools. Use opaque memberRef aliases from get_profile for allocations.',
    'Tool calls are scarce: toolCallsLeft in the confirmation message is all you may still make. Choose the stops first, then call get_menu only for the chosen places, several calls in one reply.',
    'Make a full day: about one stop every two hours of the day window, usually 4 to 6 stops per day, fewer only if the window, opening hours or budget do not allow. Across all days use at most toolCallsLeft different places.',
    'If the confirmation message says travelTimes is backend, do not call get_travel_time: order stops by their coordinates and the backend adjusts start times.',
    'When request.days is supplied, keep exactly those dates, start locations and start/end times. Include every request.pinnedPlaceIds stop. Do not change day windows.',
    'If validation fails, repair the plan and try again, but never more than two repair rounds.',
  ].join('\n');
}

/** @param {any} value */
function sanitizeError(value) {
  return {
    code: value?.code || 'TOOL_ERROR',
    message: value?.message || 'The tool could not complete the request.',
  };
}

/** @param {unknown} schema */
function geminiSchema(schema) {
  if (!schema || typeof schema !== 'object') return schema;
  if (Array.isArray(schema)) return schema.map(geminiSchema);
  const result = {};
  for (const [key, value] of Object.entries(schema)) {
    if (
      key === 'dependencies' ||
      key === 'additionalItems' ||
      key === 'additionalProperties'
    )
      continue;
    if (key === 'const') {
      result.enum = [value];
      continue;
    }
    if (key === 'maxLength' || key === 'minLength' || key === 'pattern')
      continue;
    result[key] = geminiSchema(value);
  }
  return result;
}

/** @returns {object[]} */
export function createGeminiToolDeclarations() {
  return Object.entries(toolSchemas).map(([name, schema]) => ({
    name,
    description: `Backend ${name} tool.`,
    parameters: geminiSchema(schema.args),
  }));
}

/** The starting place and day window come from the request, never from the
 * model: on a day whose date matches, the backend writes them back before it
 * re-times the stops. A day with another date is left for the validator.
 * @param {import('../contracts/types.ts').Plan} plan @param {any} days */
function withRequestedFrame(plan, days) {
  if (!Array.isArray(days)) return plan;
  return {
    ...plan,
    days: plan.days.map((day, index) => {
      const asked = days[index];
      if (!asked || asked.date !== day.date) return day;
      const { startPlaceId, startMinute, endMinute } = asked;
      return { ...day, startPlaceId, startMinute, endMinute };
    }),
  };
}

/**
 * Run one bounded agent interaction. The model must expose:
 * `generate({ system, contents, tools }) -> Promise<object>`.
 * @param {{ tools: Record<string, Function>, model: { generate: Function }, request: object, candidateConfirmation?: boolean, confirmedCandidateIds?: string[], confirmedCandidates?: import('../contracts/types.ts').PlaceSummary[], memberScoring?: boolean, retimeFrame?: boolean, getTravelTime?: (from: string, to: string) => number | Promise<number>, wetHours?: (date: string) => Set<number> | null, onProgress?: (progress: any) => void, observe?: import('../observability/types.ts').Observe, initialState?: {toolCalls: number, repairRounds: number, elapsedMs: number, contents: any[], toolLog: any[]}, clock?: () => number, limits?: Partial<{ maxRepairRounds: number, maxToolCalls: number, timeoutMs: number }> }} options
 */
export async function runAgent(options) {
  const clock = options.clock || Date.now;
  const started = options.observe ? clock() : 0;
  const result = await withDeadline(options, runAgentLoop);
  if (
    options.observe &&
    ['timeout', 'tool-limit', 'repair-limit'].includes(result.stopReason)
  )
    options.observe('run_limited', {
      reason: result.stopReason,
      elapsedMs: Math.max(
        0,
        clock() - started + (options.initialState?.elapsedMs ?? 0),
      ),
      toolCalls: result.toolCalls,
      repairRounds: result.repairRounds,
    });
  return result;
}

/** @param {any} options */
async function runAgentLoop(options) {
  assertNoPrivateFields(options.request);
  const clock = options.clock || Date.now;
  const limits = { ...AGENT_DEFAULTS, ...options.limits };
  const startedAt = clock();
  const deadline =
    startedAt + limits.timeoutMs - (options.initialState?.elapsedMs ?? 0);
  const toolLog = structuredClone(options.initialState?.toolLog ?? []);
  const candidateResults = [];
  /** @type {Array<{ role: string, parts: object[] }> } */
  const contents = [
    ...structuredClone(options.initialState?.contents ?? []),
    {
      role: 'user',
      parts: [{ text: JSON.stringify(options.request) }],
    },
  ];
  let toolCalls = options.initialState?.toolCalls ?? 0;
  let repairRounds = options.initialState?.repairRounds ?? 0;
  options.onProgress({ toolCalls, repairRounds, toolLog });
  let bestPlan = null;
  const budgetReason = () => (clock() >= deadline ? 'timeout' : 'tool-limit');
  // Lowered for scheduling so validate_plan and compute_cost can still run.
  let scheduleToolCap = limits.maxToolCalls;
  let toolBudgetSpent = false;

  const callTool = async (
    call,
    allowedTools,
    confirmedCandidateIds = null,
    source = 'model',
    includeBackendResult = true,
  ) => {
    if (toolCalls >= limits.maxToolCalls || clock() >= deadline) return null;
    const toolStarted = options.observe ? clock() : 0;
    let schemaValid = false;
    if (options.observe && Object.hasOwn(toolSchemas, call?.name)) {
      try {
        parseToolArgs(call.name, call?.args ?? {});
        schemaValid = true;
      } catch {
        // Schema validity is separate from whether workflow policy permits the call.
      }
    }
    const observeTool = (ok) => {
      if (!options.observe) return;
      options.observe('tool_call', {
        tool: Object.hasOwn(toolSchemas, call?.name) ? call.name : 'unknown',
        source,
        durationMs: Math.max(0, clock() - toolStarted),
        schemaValid,
        ok,
      });
    };
    toolCalls += 1;
    options.onProgress({ toolCalls });
    const args = call?.args ?? {};
    // Every counted call is logged with the arguments as the model sent them,
    // before any check, so the log always has one line per call.
    /** @type {{name:string,args:unknown,source?:string,result?:unknown,error?:{code:string,message:string}}} */
    const entry = {
      name: typeof call?.name === 'string' ? call.name : String(call?.name),
      args: structuredClone(args),
      ...(source === 'backend' ? { source } : {}),
    };
    let parsedArgs;
    try {
      if (
        !call ||
        typeof call.name !== 'string' ||
        !allowedTools.has(call.name)
      ) {
        throw new AgentError(
          'TOOL_NOT_ALLOWED',
          'The model requested an unavailable tool.',
        );
      }
      if (
        confirmedCandidateIds &&
        call.name === 'get_menu' &&
        !confirmedCandidateIds.has(args.placeId)
      ) {
        throw new AgentError(
          'UNCONFIRMED_PLACE',
          'The model requested data for a place the user did not confirm.',
        );
      }
      parsedArgs = parseToolArgs(call.name, args);
      schemaValid = true;
      if (parsedArgs.plan && confirmedCandidateIds) {
        if (
          parsedArgs.plan.days.some((day) =>
            day.stops.some((stop) => !confirmedCandidateIds.has(stop.placeId)),
          )
        )
          throw new AgentError(
            'UNCONFIRMED_PLACE',
            'A plan must use confirmed candidates only.',
          );
        bestPlan = parsedArgs.plan;
        options.onProgress({ plan: bestPlan });
      }
    } catch (error) {
      observeTool(false);
      entry.error = sanitizeError(error);
      toolLog.push(entry);
      options.onProgress({ toolLog });
      throw error;
    }
    try {
      const result = await options.tools[call.name](parsedArgs);
      observeTool(true);
      if (call.name === 'validate_plan' && options.observe)
        options.observe(
          'validator_run',
          validationMetrics(
            result,
            'agent',
            Math.max(0, clock() - toolStarted),
          ),
        );
      entry.result = structuredClone(result);
      toolLog.push(entry);
      options.onProgress({ toolLog });
      if (source === 'backend' && includeBackendResult)
        contents.push({
          role: 'user',
          parts: [
            {
              text: JSON.stringify({
                backendToolResult: { name: call.name, result },
              }),
            },
          ],
        });
      if (call.name === 'search_places')
        candidateResults.push(...candidatePlaces(result));
      return result;
    } catch (error) {
      observeTool(false);
      entry.error = sanitizeError(error);
      toolLog.push(entry);
      options.onProgress({ toolLog });
      throw error;
    }
  };

  const generateUntilText = async (
    phase,
    allowedTools,
    confirmedCandidateIds = null,
  ) => {
    const cap = phase === 'schedule' ? scheduleToolCap : limits.maxToolCalls;
    const reserved = cap < limits.maxToolCalls;
    let nudged = false;
    for (;;) {
      const spent = toolCalls >= cap;
      // With calls reserved, the model still gets one turn to write the plan.
      if (clock() >= deadline || (spent && !reserved)) {
        return { limited: true, text: '' };
      }
      if (spent) toolBudgetSpent = true;
      const response = await options.model.generate({
        system: spent
          ? `${systemPrompt(phase)} No tool calls are left. Return the Plan JSON now, using only places whose menu you already read.`
          : systemPrompt(phase),
        contents,
        tools: spent ? [] : createGeminiToolDeclarations(),
      });
      const text = textFromModel(response);
      if (spent && !text.trim()) {
        // With no tools offered the model may still answer with a call. A
        // plan it meant to check is its answer; anything else gets one
        // reminder, a model request that spends no tool call.
        const offered = functionCallsFromModel(response).find(
          (call) =>
            ['validate_plan', 'compute_cost'].includes(call.name) &&
            call.args?.plan,
        );
        if (offered)
          return {
            limited: false,
            text: JSON.stringify({ plan: offered.args.plan }),
          };
        if (!nudged) {
          nudged = true;
          const reminder = {
            text: 'No tool calls are left and none will run. Reply with only the Plan JSON now.',
          };
          const last = contents.at(-1);
          if (last?.role === 'user') last.parts.push(reminder);
          else contents.push({ role: 'user', parts: [reminder] });
          continue;
        }
      }
      const calls = spent ? [] : functionCallsFromModel(response);
      if (!calls.length) return { limited: false, text };

      const functionParts = [];
      for (const call of calls) {
        if (reserved && toolCalls >= cap) {
          functionParts.push({
            functionResponse: {
              name: call.name,
              ...(call.id ? { id: call.id } : {}),
              response: {
                error: {
                  code: 'TOOL_BUDGET',
                  message: 'No tool calls are left.',
                },
              },
            },
          });
          continue;
        }
        try {
          const result = await callTool(
            call,
            allowedTools,
            confirmedCandidateIds,
          );
          if (result === null) return { limited: true, text: '' };
          functionParts.push({
            functionResponse: {
              name: call.name,
              ...(call.id ? { id: call.id } : {}),
              response: result,
            },
          });
        } catch (error) {
          functionParts.push({
            functionResponse: {
              name: call.name,
              ...(call.id ? { id: call.id } : {}),
              response: { error: sanitizeError(error) },
            },
          });
        }
      }
      const modelParts = modelPartsFromResponse(response);
      contents.push({
        role: 'model',
        parts: modelParts.length
          ? modelParts
          : calls.map((call) => ({ functionCall: call })),
      });
      contents.push({ role: 'user', parts: functionParts });
      if (
        phase === 'candidates' &&
        candidateResults.length >= 8 &&
        toolCalls < limits.maxToolCalls
      ) {
        const reviewResponse = await options.model.generate({
          system: `${systemPrompt('candidates')} Return the scored 8–12 candidate review now; do not call tools.`,
          contents,
          tools: [],
        });
        return { limited: false, text: textFromModel(reviewResponse) };
      }
    }
  };

  let candidates = options.confirmedCandidates;
  if (candidates && options.candidateConfirmation !== true)
    throw new AgentError(
      'CANDIDATES_NOT_CONFIRMED',
      'The candidate selection must be confirmed.',
    );
  if (!candidates) {
    let candidateRun;
    if (options.memberScoring) {
      // The brief permits fixed-order JSON tools; the model scores and frames
      // the day. Reserve nine tool attempts for scheduling after confirmation.
      let limited = false;
      for (const name of ['get_profile', 'search_places', 'get_menu']) {
        const args =
          name === 'get_profile'
            ? { member: 'self' }
            : name === 'get_menu'
              ? { placeId: candidateResults[0]?.id }
              : {};
        const result = await callTool(
          { name, args },
          CANDIDATE_TOOLS,
          null,
          'backend',
        );
        if (result === null) {
          limited = true;
          break;
        }
      }
      const response = limited
        ? null
        : await options.model.generate({
            system: `${systemPrompt('candidates')} The backend has already executed the first three JSON tools. Use their results in the conversation; do not request tools. Score and propose 8–12 places with memberScores and timeOfDay now.`,
            contents,
            tools: [],
          });
      candidateRun = { limited, text: textFromModel(response) };
    } else
      candidateRun = await generateUntilText('candidates', CANDIDATE_TOOLS);
    candidates = [
      ...new Map(candidateResults.map((place) => [place.id, place])).values(),
    ];
    let candidateReview = candidateReviewFromModel(
      candidateRun.text,
      candidates,
    );
    if (!candidateRun.limited && !candidateReview) {
      const correction = await options.model.generate({
        system: `${systemPrompt('candidates')} The previous response was invalid. Correct it now and output only the exact JSON shape requested, with integer score and reason fields for each candidate.`,
        contents,
        tools: [],
      });
      candidateReview = candidateReviewFromModel(
        textFromModel(correction),
        candidates,
      );
    }
    if (candidateReview) candidates = candidateReview.map(({ place }) => place);
    const resume = {
      contents: structuredClone(contents),
      toolLog: structuredClone(toolLog),
      toolCalls,
      repairRounds,
      elapsedMs: clock() - startedAt + (options.initialState?.elapsedMs ?? 0),
    };
    if (candidateRun.limited) {
      return {
        status: 'limited',
        phase: 'candidate-review',
        candidates,
        candidateReview,
        plan: null,
        cost: null,
        validation: null,
        warning: limitWarning(clock(), deadline),
        stopReason: budgetReason(),
        toolCalls,
        repairRounds,
        toolLog,
      };
    }
    if (options.candidateConfirmation !== true) {
      return {
        status: 'candidate-review-required',
        phase: 'candidate-review',
        candidates,
        candidateReview,
        candidateMessage: candidateRun.text,
        resume,
        plan: null,
        cost: null,
        validation: null,
        warning:
          candidates.length < 8 || candidates.length > 12
            ? 'Candidate count is outside the required 8–12 range.'
            : null,
        toolCalls,
        repairRounds,
        toolLog,
      };
    }

    if (candidates.length < 8 || candidates.length > 12 || !candidateReview) {
      return {
        status: 'candidate-review-required',
        phase: 'candidate-review',
        candidates,
        candidateReview,
        plan: null,
        cost: null,
        validation: null,
        warning:
          'The candidate review must contain 8–12 places with scores from 0–10 and reasons.',
        toolCalls,
        repairRounds,
        toolLog,
      };
    }
  }
  options.onProgress({ candidates, phase: 'schedule-review' });

  const confirmedCandidateIds = new Set(
    (options.confirmedCandidateIds || candidates.map(({ id }) => id)).filter(
      (id) => candidates.some((candidate) => candidate.id === id),
    ),
  );
  if (confirmedCandidateIds.size < 1) {
    throw new AgentError(
      'CANDIDATES_NOT_CONFIRMED',
      'At least one candidate must be confirmed before scheduling.',
    );
  }

  // Keep validate_plan, one re-check after a repair, and compute_cost.
  if (toolCalls + 3 <= limits.maxToolCalls)
    scheduleToolCap = limits.maxToolCalls - 3;
  else if (toolCalls + 2 <= limits.maxToolCalls)
    scheduleToolCap = limits.maxToolCalls - 2;
  // A selection made by hand skips the proposal step, so the model has only IDs
  // and re-timing has no opening hours. Read both once through the tools.
  if (options.getTravelTime) {
    for (const name of ['get_profile', 'search_places']) {
      if (toolLog.some((entry) => entry.name === name && entry.result))
        continue;
      if (toolCalls >= scheduleToolCap) break;
      const result = await callTool(
        { name, args: name === 'get_profile' ? { member: 'self' } : {} },
        new Set([name]),
        null,
        'backend',
      );
      if (result === null) break;
      contents.push({
        role: 'user',
        parts: [{ text: JSON.stringify({ tool: name, result }) }],
      });
    }
  }
  contents.push({
    role: 'user',
    parts: [
      {
        text: JSON.stringify({
          candidateConfirmation: true,
          confirmedCandidateIds: [...confirmedCandidateIds],
          toolCallsLeft: Math.max(0, scheduleToolCap - toolCalls),
          ...(options.getTravelTime ? { travelTimes: 'backend' } : {}),
        }),
      },
    ],
  });
  /** Schedule in two model turns without tools, so menus never use up the
   * calls: the model picks stops and times, the backend reads the menus of
   * exactly those places (counted tool calls), then the model picks items.
   * Returns null to fall back to the open tool loop. */
  const framedSchedule = async () => {
    const menuRead = (placeId) =>
      toolLog.some(
        (entry) =>
          entry.name === 'get_menu' &&
          entry.args?.placeId === placeId &&
          entry.result,
      );
    const alreadyRead = [...confirmedCandidateIds].filter(menuRead).length;
    const maxPlaces = Math.min(
      confirmedCandidateIds.size,
      alreadyRead + Math.max(0, scheduleToolCap - toolCalls),
    );
    if (maxPlaces < 1) return null;
    const pickStops = [
      systemPrompt('schedule'),
      'This turn: choose the stops only; menus come next and no tools run now.',
      `Use at most ${maxPlaces} different places in total. Every day needs at least one stop, and include every request.pinnedPlaceIds stop.`,
      'Order stops so travel is short, keep visits inside opening hours, and leave a little time between stops for travel.',
      'If a date may have no rain forecast (more than six days after asOf or today), prefer indoor places for that date.',
      'Return ONLY JSON: {"days":[{"date":"YYYY-MM-DD","stops":[{"placeId":"...","startMinute":600,"endMinute":660}]}]}.',
    ].join('\n');
    let frame = null;
    for (let attempt = 0; attempt < 2 && !frame; attempt++) {
      if (clock() >= deadline) return null;
      const response = await options.model.generate({
        system:
          attempt === 0
            ? pickStops
            : `${pickStops}\nThe previous answer was not usable. Reply with only that JSON, with at least one stop on every day.`,
        contents,
        tools: [],
      });
      frame = stopFrameFromModel(
        textFromModel(response),
        confirmedCandidateIds,
        maxPlaces,
      );
    }
    if (!frame) return null;
    contents.push({
      role: 'model',
      parts: [{ text: JSON.stringify({ days: frame }) }],
    });
    const chosen = [
      ...new Set(frame.flatMap((day) => day.stops.map((s) => s.placeId))),
    ];
    for (const placeId of chosen) {
      if (menuRead(placeId)) continue;
      if (toolCalls >= scheduleToolCap) break;
      try {
        const result = await callTool(
          { name: 'get_menu', args: { placeId } },
          new Set(['get_menu']),
          confirmedCandidateIds,
          'backend',
        );
        if (result === null) break;
      } catch {
        // The failed call is logged; the model is told the menu is missing.
      }
    }
    const fillItems = [
      systemPrompt('schedule'),
      'This turn: the menus of the chosen stops are in the conversation and no tools run now.',
      'Return the complete Plan JSON with those stops and times, keeping each day window from the request.',
      "At every stop give every memberRef at least one item from that place's menu, preferring the entry ticket or a cheap item when the budget is tight. Leave out a stop whose menu is missing.",
    ].join('\n');
    for (let attempt = 0; attempt < 2; attempt++) {
      if (clock() >= deadline) return null;
      const response = await options.model.generate({
        system:
          attempt === 0
            ? fillItems
            : `${fillItems}\nThe previous answer was not a readable Plan JSON. Reply with only the Plan JSON.`,
        contents,
        tools: [],
      });
      const text = textFromModel(response);
      if (planFromModel(text)) return { limited: false, text };
    }
    return null;
  };
  const repairWithoutTools = async () => {
    const repair = [
      systemPrompt('schedule'),
      'Repair turn: no tools run now. Fix every violation in the validation result.',
      'Spending over a cap or total: remove the most expensive stop or choose a cheaper item (a free entry costs 0 VND); keep at least one stop each day.',
      'A closed stop: move it inside the opening hours or remove it. Travel time: leave a larger gap or remove a stop.',
      'Use only places whose menu is in the conversation. Return only the complete Plan JSON.',
    ].join('\n');
    for (let attempt = 0; attempt < 2; attempt++) {
      if (clock() >= deadline) return { limited: true, text: '' };
      const response = await options.model.generate({
        system:
          attempt === 0
            ? repair
            : `${repair}\nThe previous answer was not a readable Plan JSON. Reply with only the Plan JSON.`,
        contents,
        tools: [],
      });
      const text = textFromModel(response);
      if (planFromModel(text)) return { limited: false, text };
    }
    return { limited: false, text: '' };
  };
  const framedRun = options.getTravelTime ? await framedSchedule() : null;
  const framed = Boolean(framedRun);
  const scheduleRun =
    framedRun ??
    (await generateUntilText(
      'schedule',
      new Set(Object.keys(options.tools)),
      confirmedCandidateIds,
    ));
  if (scheduleRun.limited) {
    return {
      status: 'limited',
      phase: 'schedule-review',
      candidates,
      plan: bestPlan,
      cost: null,
      validation: null,
      warning: limitWarning(clock(), deadline),
      stopReason: budgetReason(),
      toolCalls,
      repairRounds,
      toolLog,
    };
  }

  let plan = planFromModel(scheduleRun.text);
  if (
    plan &&
    plan.days.some((day) =>
      day.stops.some((stop) => !confirmedCandidateIds.has(stop.placeId)),
    )
  ) {
    plan = null;
  }
  if (plan) options.onProgress({ plan });
  // Stays null when the loop ends because there is no readable plan.
  let stopReason = null;
  while (plan) {
    if (clock() >= deadline || toolCalls + 2 > limits.maxToolCalls) {
      stopReason = budgetReason();
      break;
    }
    if (options.retimeFrame) {
      plan = withRequestedFrame(plan, options.request?.days);
      plan = await placeFrameWithinHours(plan, {
        toolLog,
        wetHours: options.wetHours,
        // The backend may read the matrix itself, as the validator does; the
        // twelve calls are then left for what only the model can ask for.
        call: options.getTravelTime
          ? async (_name, { fromPlaceId, toPlaceId }) => ({
              minutes: await options.getTravelTime(fromPlaceId, toPlaceId),
            })
          : (name, args) =>
              callTool(
                { name, args },
                new Set(['get_travel_time']),
                confirmedCandidateIds,
                'backend',
              ),
      });
      options.onProgress({ plan });
      if (toolCalls + 2 > limits.maxToolCalls || clock() >= deadline) {
        stopReason = budgetReason();
        break;
      }
    }
    // Trace the final checks as backend calls; repair feedback below already
    // supplies validation, so their results do not add conversation messages.
    const validation = await callTool(
      { name: 'validate_plan', args: { plan } },
      new Set(['validate_plan']),
      confirmedCandidateIds,
      'backend',
      false,
    );
    if (validation.valid) {
      const cost = await callTool(
        { name: 'compute_cost', args: { plan } },
        new Set(['compute_cost']),
        confirmedCandidateIds,
        'backend',
        false,
      );
      return {
        status: 'ready-to-save',
        phase: 'schedule-review',
        candidates,
        plan,
        cost,
        validation,
        warning: null,
        toolCalls,
        repairRounds,
        toolLog,
      };
    }
    if (repairRounds >= limits.maxRepairRounds) {
      stopReason = 'repair-limit';
      break;
    }
    repairRounds += 1;
    options.observe?.('repair_round', { round: repairRounds });
    options.onProgress({ repairRounds });
    // The model repairs the plan that was checked, as re-timed by the backend.
    if (framed)
      contents.push({
        role: 'model',
        parts: [{ text: JSON.stringify({ plan }) }],
      });
    contents.push({
      role: 'user',
      parts: [
        {
          text: JSON.stringify({
            validation,
            instruction:
              'Repair the plan and return only the complete Plan JSON.',
          }),
        },
      ],
    });
    // After a two-step schedule the menus are all read, so the repair is a
    // tool-less turn; the open tool loop made the model ask for tools instead.
    const repaired = framed
      ? await repairWithoutTools()
      : await generateUntilText(
          'schedule',
          new Set(Object.keys(options.tools)),
          confirmedCandidateIds,
        );
    if (repaired.limited) {
      stopReason = budgetReason();
      break;
    }
    plan = planFromModel(repaired.text);
    if (
      plan &&
      plan.days.some((day) =>
        day.stops.some((stop) => !confirmedCandidateIds.has(stop.placeId)),
      )
    ) {
      plan = null;
    }
    if (plan) options.onProgress({ plan });
  }

  return {
    status: 'limited',
    phase: 'schedule-review',
    candidates,
    plan: plan ?? bestPlan,
    cost: null,
    validation: null,
    warning: limitWarning(clock(), deadline),
    stopReason:
      stopReason ??
      (repairRounds >= limits.maxRepairRounds
        ? 'repair-limit'
        : toolBudgetSpent
          ? 'tool-limit'
          : 'unusable-plan'),
    toolCalls,
    repairRounds,
    toolLog,
  };
}
