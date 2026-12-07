import { toolSchemas } from '../contracts/schemas.js';
import { parsePlan, parseToolArgs } from '../contracts/validate.js';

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
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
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
  }));
  if (
    review.length < 8 ||
    review.length > 12 ||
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

/** @param {string} phase */
function systemPrompt(phase) {
  const common = [
    'You are the backend travel-planning agent.',
    'Use only the provided JSON tools for place, profile, menu, travel and weather data.',
    'Never invent a place, menu item, opening hour, travel time or weather value.',
    'Never request or output user IDs, group IDs, names or email addresses.',
    'Money is calculated only by compute_cost; do not calculate or provide totals yourself.',
    'All tool arguments must use the exact schemas provided.',
  ];
  if (phase === 'candidates') {
    return [
      ...common,
      'Collect candidate places with get_profile, search_places and get_menu only.',
      'Stop after candidate collection. Do not build a final schedule yet.',
      'Return ONLY JSON in this exact shape: {"candidates":[{"placeId":"...","score":0,"reason":"..."}]}.',
      'Include 8 to 12 candidates. Every candidate must have an integer score from 0 to 10 and a non-empty reason.',
      'Use exactly the keys placeId, score, and reason; do not use name, fitReason, markdown, or any other keys.',
    ].join('\n');
  }
  return [
    ...common,
    'Build a plan only from the candidate places confirmed by the user.',
    'Return the final plan as JSON matching the Plan schema, either directly or as {"plan": ...}.',
    'Call compute_cost and validate_plan before finishing.',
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

/**
 * Run one bounded agent interaction. The model must expose:
 * `generate({ system, contents, tools }) -> Promise<object>`.
 * @param {{ tools: Record<string, Function>, model: { generate: Function }, request: object, candidateConfirmation?: boolean, confirmedCandidateIds?: string[], clock?: () => number, limits?: Partial<{ maxRepairRounds: number, maxToolCalls: number, timeoutMs: number }> }} options
 */
export async function runAgent(options) {
  assertNoPrivateFields(options.request);
  const clock = options.clock || Date.now;
  const limits = { ...AGENT_DEFAULTS, ...options.limits };
  const startedAt = clock();
  const deadline = startedAt + limits.timeoutMs;
  const toolLog = [];
  const candidateResults = [];
  /** @type {Array<{ role: string, parts: object[] }> } */
  const contents = [
    {
      role: 'user',
      parts: [{ text: JSON.stringify(options.request) }],
    },
  ];
  let toolCalls = 0;
  let repairRounds = 0;

  const callTool = async (call, allowedTools, confirmedCandidateIds = null) => {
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
    if (toolCalls >= limits.maxToolCalls || clock() >= deadline) return null;
    const args = call.args ?? {};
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
    const parsedArgs = parseToolArgs(call.name, args);
    toolCalls += 1;
    const entry = { name: call.name, args: structuredClone(parsedArgs) };
    try {
      const result = await options.tools[call.name](parsedArgs);
      entry.result = structuredClone(result);
      toolLog.push(entry);
      if (call.name === 'search_places')
        candidateResults.push(...candidatePlaces(result));
      return result;
    } catch (error) {
      entry.error = sanitizeError(error);
      toolLog.push(entry);
      throw error;
    }
  };

  const generateUntilText = async (
    phase,
    allowedTools,
    confirmedCandidateIds = null,
  ) => {
    for (;;) {
      if (clock() >= deadline || toolCalls >= limits.maxToolCalls) {
        return { limited: true, text: '' };
      }
      const response = await options.model.generate({
        system: systemPrompt(phase),
        contents,
        tools: createGeminiToolDeclarations(),
      });
      const calls = functionCallsFromModel(response);
      const text = textFromModel(response);
      if (!calls.length) return { limited: false, text };

      const functionParts = [];
      for (const call of calls) {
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

  const candidateRun = await generateUntilText('candidates', CANDIDATE_TOOLS);
  const candidates = [
    ...new Map(candidateResults.map((place) => [place.id, place])).values(),
  ];
  let candidateReview = candidateReviewFromModel(candidateRun.text, candidates);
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

  contents.push({
    role: 'user',
    parts: [
      {
        text: JSON.stringify({
          candidateConfirmation: true,
          confirmedCandidateIds: [...confirmedCandidateIds],
        }),
      },
    ],
  });
  const scheduleRun = await generateUntilText(
    'schedule',
    new Set(Object.keys(options.tools)),
    confirmedCandidateIds,
  );
  if (scheduleRun.limited) {
    return {
      status: 'limited',
      phase: 'schedule-review',
      candidates,
      candidateReview,
      plan: null,
      cost: null,
      validation: null,
      warning: limitWarning(clock(), deadline),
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
  while (plan && repairRounds <= limits.maxRepairRounds) {
    if (clock() >= deadline || toolCalls + 2 > limits.maxToolCalls) break;
    const validation = await callTool(
      { name: 'validate_plan', args: { plan } },
      new Set(['validate_plan']),
      confirmedCandidateIds,
    );
    if (validation.valid) {
      const cost = await callTool(
        { name: 'compute_cost', args: { plan } },
        new Set(['compute_cost']),
        confirmedCandidateIds,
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
    if (repairRounds >= limits.maxRepairRounds) break;
    repairRounds += 1;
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
    const repaired = await generateUntilText(
      'schedule',
      new Set(Object.keys(options.tools)),
      confirmedCandidateIds,
    );
    if (repaired.limited) break;
    plan = planFromModel(repaired.text);
    if (
      plan &&
      plan.days.some((day) =>
        day.stops.some((stop) => !confirmedCandidateIds.has(stop.placeId)),
      )
    ) {
      plan = null;
    }
  }

  return {
    status: 'limited',
    phase: 'schedule-review',
    candidates,
    plan,
    cost: null,
    validation: null,
    warning: limitWarning(clock(), deadline),
    toolCalls,
    repairRounds,
    toolLog,
  };
}
