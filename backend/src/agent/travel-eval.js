// The agent command in the class eval format (travel-eval/README.md).
// Requests, weather, plans and the tool log use the lecturer's shapes; inside,
// the same agent, seven tools, cost function and validator as the web app run.
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { runAgent } from './index.js';
import { createClassDataReader } from '../data/class-dataset.js';
import { createTools } from '../tools/index.js';
import { keepDayFrame, sameDayFrame } from '../tools/day-frame.js';
import { eligibleCandidates } from '../plans/proposal.js';
import { calculatePlanCost } from '../cost/index.js';
import { createPlanValidator } from '../validator/index.js';
import { visitSlots } from './open-slots.js';
import { buildSimplePlan } from './simple-plan.js';

export const INDIVIDUAL_MEMBER = 'me';
const ID = /^[A-Za-z0-9_-]{1,64}$/;
// The model's share of the 90 seconds. The rest is for the backend's own plan.
const MODEL_TIMEOUT_MS = 50_000;
// The profile tool accepts at most this many characters per interest.
const INTEREST_LENGTH = 200;
const MONEY = (value) => Number.isSafeInteger(value) && value >= 0;

export class EvalInputError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'EvalInputError';
    this.code = 'EVAL_INPUT';
  }
}

/** @param {unknown} value @returns {number | null} */
export function minuteOf(value) {
  if (value === '24:00') return 1440;
  const match =
    typeof value === 'string'
      ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
      : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** @param {number} minute */
export function clockTime(minute) {
  const hours = String(Math.floor(minute / 60)).padStart(2, '0');
  return `${hours}:${String(minute % 60).padStart(2, '0')}`;
}

const isDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/**
 * Check one request line and turn it into the backend's session, group and
 * public request. Member ids ("me", "m1") become the opaque memberRef aliases;
 * names and emails never exist here.
 * @param {any} request
 */
export function evalContext(request) {
  const fail = (message) => {
    throw new EvalInputError(`${request?.id ?? 'request'}: ${message}`);
  };
  if (!request || typeof request !== 'object') fail('must be an object');
  if (typeof request.id !== 'string' || !ID.test(request.id))
    fail('"id" must be a short id');
  if (!isDate(request.asOf)) fail('"asOf" must be a date');
  if (
    !Array.isArray(request.dates) ||
    !request.dates.length ||
    !request.dates.every(isDate)
  )
    fail('"dates" must be a list of dates');
  const from = minuteOf(request.hours?.from);
  const to = minuteOf(request.hours?.to);
  if (from === null || to === null || from >= to)
    fail('"hours" must be {"from":"HH:MM","to":"HH:MM"}');
  if (typeof request.startingPoint !== 'string')
    fail('"startingPoint" must be a place id');
  const budget = request.budget;
  let members;
  let totalVnd;
  if (budget?.kind === 'individual') {
    if (!MONEY(budget.amount)) fail('an individual budget needs "amount"');
    members = [{ id: INDIVIDUAL_MEMBER, cap: budget.amount }];
    totalVnd = budget.amount;
  } else if (budget?.kind === 'group') {
    if (!MONEY(budget.total)) fail('a group budget needs "total"');
    if (!Array.isArray(budget.members) || !budget.members.length)
      fail('a group budget needs "members"');
    members = budget.members.map((member) => {
      if (typeof member?.id !== 'string' || !ID.test(member.id))
        fail('each member needs an id');
      const cap = member.cap ?? null;
      if (cap !== null && !MONEY(cap)) fail('a cap must be whole VND');
      return { id: member.id, cap };
    });
    totalVnd = budget.total;
  } else fail('"budget.kind" must be individual or group');

  const caps = members
    .map((member) => member.cap)
    .filter((cap) => cap !== null);
  const lowestCapVnd = caps.length ? Math.min(...caps) : null;
  const key = request.id;
  const session = { userId: `eval-${key}-1`, groupId: `eval-${key}` };
  const group = {
    id: session.groupId,
    totalBudgetVnd: totalVnd,
    // Everyone stays within the lowest cap in the group (the eval's reading);
    // a member without a cap is bound by it, or by the total when nobody has one.
    members: members.map((member, index) => ({
      userId: `eval-${key}-${index + 1}`,
      memberRef: member.id,
      capVnd: member.cap ?? lowestCapVnd ?? totalVnd,
      interests: Array.isArray(request.interests?.[member.id])
        ? request.interests[member.id]
            .filter((x) => typeof x === 'string' && x.length > 0)
            .map((x) => x.slice(0, INTEREST_LENGTH))
        : [],
      visitedPlaceIds: [],
    })),
  };
  const dates = [...new Set(request.dates)].sort(
    (a, b) => Date.parse(a) - Date.parse(b),
  );
  const days = dates.map((date) => ({
    date,
    startPlaceId: request.startingPoint,
    startMinute: from,
    endMinute: to,
  }));
  const publicRequest = {
    days,
    budget:
      budget.kind === 'individual'
        ? { kind: 'individual', amountVnd: totalVnd }
        : { kind: 'group', totalVnd, lowestCapVnd },
    members: members.map((member) => member.id),
  };
  return {
    requestId: request.id,
    memberIds: members.map((member) => member.id),
    session,
    group,
    days,
    publicRequest,
    // The validator's "today" is the request's asOf, as in the eval.
    now: Date.parse(`${request.asOf}T00:00:00+07:00`),
    asOf: request.asOf,
  };
}

/**
 * The eval's weather.json, read as the forecast available on asOf: the
 * eval's window is asOf to asOf + 6, so the forecast is dated asOf.
 * @param {any} weather @param {string} asOf
 * @returns {import('../contracts/types.ts').Weather}
 */
export function toInternalWeather(weather, asOf) {
  if (!weather || typeof weather.days !== 'object' || !weather.days)
    throw new EvalInputError('weather.json needs "days"');
  const hourly = [];
  const publicHolidays = [];
  for (const [date, day] of Object.entries(weather.days)) {
    if (!isDate(date) || !Array.isArray(day?.rain) || day.rain.length !== 24)
      throw new EvalInputError(`weather.json: ${date} needs 24 rain values`);
    // The eval allows a missing figure (null) and fractions. A missing hour is
    // left out; rounding up keeps 60.4 above the limit of 60.
    day.rain.forEach((percent, hour) => {
      if (percent !== null)
        hourly.push({
          date,
          hour,
          rainProbabilityPercent: Math.ceil(percent),
        });
    });
    if (typeof day.holiday === 'string')
      publicHolidays.push({ date, name: day.holiday });
  }
  return {
    forecastIssuedAt: `${asOf}T00:00:00+07:00`,
    hourly,
    publicHolidays,
  };
}

// The validator's rain rule, read here only to place stops; it still decides.
const FORECAST_DAYS = 7;
const MAX_RAIN_PERCENT = 60;
const SHORTEST_VISIT = 30;

/**
 * The hours of a date that are too wet for an outdoor stop, or null when the
 * date is outside the forecast and no outdoor stop can be checked.
 * @param {import('../contracts/types.ts').Weather} weather @param {string} asOf
 * @returns {(date: string) => Set<number> | null}
 */
export function wetHoursOf(weather, asOf) {
  return (date) => {
    const ahead = (Date.parse(date) - Date.parse(asOf)) / 86_400_000;
    if (ahead < 0 || ahead >= FORECAST_DAYS) return null;
    const dry = new Set(
      weather.hourly
        .filter(
          (entry) =>
            entry.date === date &&
            entry.rainProbabilityPercent <= MAX_RAIN_PERCENT,
        )
        .map(({ hour }) => hour),
    );
    // An hour with no figure counts as wet, as it does in the validator.
    return new Set(
      Array.from({ length: 24 }, (_, hour) => hour).filter((h) => !dry.has(h)),
    );
  };
}

/**
 * Internal allocations ({memberRef,itemId,quantity}) as eval items
 * ({item, qty?, for?}); `for` is left out when everyone has the item.
 * @param {any[]} allocations @param {string[]} memberIds
 */
function evalItems(allocations, memberIds) {
  const perMember = new Map();
  for (const { memberRef, itemId, quantity } of allocations) {
    const key = `${memberRef}\u0000${itemId}`;
    const current = perMember.get(key);
    perMember.set(key, {
      memberRef,
      itemId,
      quantity: (current?.quantity ?? 0) + quantity,
    });
  }
  const groups = new Map();
  for (const { memberRef, itemId, quantity } of perMember.values()) {
    const key = `${itemId}\u0000${quantity}`;
    if (!groups.has(key)) groups.set(key, { itemId, quantity, who: [] });
    groups.get(key).who.push(memberRef);
  }
  return [...groups.values()].map(({ itemId, quantity, who }) => {
    const everyone =
      who.length === memberIds.length &&
      memberIds.every((id) => who.includes(id));
    return {
      item: itemId,
      ...(quantity !== 1 ? { qty: quantity } : {}),
      ...(everyone ? {} : { for: who }),
    };
  });
}

/** @param {import('../contracts/types.ts').Plan} plan @param {string[]} memberIds */
export function planToStops(plan, memberIds) {
  return plan.days.flatMap((day) =>
    day.stops.map((stop) => ({
      date: day.date,
      place: stop.placeId,
      start: clockTime(stop.startMinute),
      end: clockTime(stop.endMinute),
      items: evalItems(stop.items, memberIds),
    })),
  );
}

const RENAMED = {
  get_menu: { placeId: 'place' },
  get_travel_time: { fromPlaceId: 'from', toPlaceId: 'to' },
};

/**
 * The arguments of one logged call in the eval's field names. Our tools name
 * the same fields placeId/fromPlaceId/atMinute/plan; this renames them one to
 * one and keeps anything else exactly as sent, so a malformed call still
 * counts as malformed.
 * @param {string} name @param {unknown} args @param {string[]} memberIds
 */
export function evalToolArgs(name, args, memberIds) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return args;
  const source = /** @type {Record<string, any>} */ (args);
  if (name === 'compute_cost' || name === 'validate_plan') {
    if (!('plan' in source)) return source;
    const { plan, ...rest } = source;
    try {
      return { ...rest, stops: planToStops(plan, memberIds) };
    } catch {
      return source;
    }
  }
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, value] of Object.entries(source)) {
    if (name === 'search_places' && key === 'atMinute')
      out.time =
        Number.isInteger(value) && value >= 0 && value <= 1440
          ? clockTime(value)
          : value;
    else out[RENAMED[name]?.[key] ?? key] = value;
  }
  return out;
}

/** Places open on any requested day, as the web app's proposal shortlist does
 * for one day. An outdoor place needs some dry time in the day's hours.
 * @param {any} reader @param {any[]} days
 * @param {(date: string) => Set<number> | null} wetHours */
async function shortlistFor(reader, days, wetHours) {
  const seen = new Map();
  const visitable = (place, day) =>
    visitSlots(place, day.date, wetHours).some(
      ({ start, end }) =>
        Math.min(end, day.endMinute) - Math.max(start, day.startMinute) >=
        SHORTEST_VISIT,
    );
  for (const day of days) {
    let places = [];
    try {
      places = await eligibleCandidates(
        {
          ...reader,
          listPlaces: async () =>
            (await reader.listPlaces()).filter(
              (place) => place.indoor || visitable(place, day),
            ),
        },
        day,
      );
    } catch (error) {
      if (error?.status !== 422) throw error;
    }
    for (const place of places)
      if (!seen.has(place.id)) seen.set(place.id, place);
  }
  return [...seen.values()].slice(0, 40);
}

const NO_USAGE = Object.freeze({
  providerRequests: 0,
  inputTokens: 0,
  outputTokens: 0,
  thinkingTokens: 0,
});

/** @param {unknown} value */
function publicError(value) {
  const error =
    /** @type {{ code?: string, message?: string, status?: number }} */ (value);
  return {
    code: error?.code || 'EVALUATION_ERROR',
    message: error?.message || 'The request failed.',
    ...(Number.isInteger(error?.status)
      ? { providerStatus: error.status }
      : {}),
  };
}

/**
 * The plan to write for one request. The agent's plan is kept only when the
 * backend validator accepts it, also when the agent stopped at a limit before
 * checking it. Otherwise backend code builds a simple plan, held to the same
 * validator. With neither, there is no plan: a draft over a cap is not written.
 * These checks are the backend's own, like the ones at Save, and not tool calls
 * of the agent, so they are not in the tool log.
 * @param {any} context @param {any} reader
 * @param {(date: string) => Set<number> | null} wetHours @param {any} agentPlan
 * @param {string[]} preferredIds
 */
async function finishPlan(context, reader, wetHours, agentPlan, preferredIds) {
  const validate = createPlanValidator({
    dataReader: reader,
    computeCost: (plan, session) => calculatePlanCost(reader, session, plan),
    now: () => context.now,
  });
  const accepted = async (plan) =>
    Boolean(plan) &&
    sameDayFrame(plan, context.days) &&
    (await validate(plan, context.session)).valid;
  if (await accepted(agentPlan)) return { plan: agentPlan, by: 'model' };
  const plan = await buildSimplePlan({
    places: await reader.listPlaces(),
    days: context.days,
    group: context.group,
    getTravelTime: reader.getTravelTime,
    wetHours,
    preferredIds,
  });
  return (await accepted(plan))
    ? { plan, by: 'backend' }
    : { plan: null, by: null };
}

/**
 * Run every request through the agent and write plans.jsonl, tool-log.jsonl
 * and run-report.json in `outDir`. When the model fails, the plan comes from
 * the backend and the report says so in `plannedBy`. Every request gets a plan
 * line and its logged calls, so nothing is hidden from the eval.
 * `pauseMs` waits between requests, outside every plan's own `seconds`, so a
 * provider's per-minute quota is not spent by one burst.
 * @param {{ dataDir: string, requestsPath: string, outDir: string, model: { generate: Function }, modelName?: string, clock?: () => number, limits?: { timeoutMs?: number, maxToolCalls?: number, maxRepairRounds?: number }, pauseMs?: number }} options
 */
export async function runTravelEval(options) {
  const clock = options.clock ?? Date.now;
  const lines = (await readFile(options.requestsPath, 'utf8'))
    .split(/\r?\n/)
    .filter((line) => line.trim());
  const requests = lines.map((line, index) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new EvalInputError(`requests line ${index + 1} is not JSON`);
    }
  });
  const weatherPath = join(options.dataDir, 'weather.json');
  const weatherFile = JSON.parse(await readFile(weatherPath, 'utf8'));
  const sha256 = async (path) =>
    createHash('sha256')
      .update(await readFile(path))
      .digest('hex');

  const limits = { timeoutMs: MODEL_TIMEOUT_MS, ...options.limits };
  const plans = [];
  const toolLog = [];
  /** @type {any[]} */
  const report = [];
  await mkdir(options.outDir, { recursive: true });
  const plansPath = join(options.outDir, 'plans.jsonl');
  const toolLogPath = join(options.outDir, 'tool-log.jsonl');
  await writeFile(plansPath, '');
  await writeFile(toolLogPath, '');
  const startedFrom = {
    requestsSha256: await sha256(options.requestsPath),
    weatherSha256: await sha256(weatherPath),
    placesSha256: await sha256(join(options.dataDir, 'places.json')),
    menuSha256: await sha256(join(options.dataDir, 'menu_items.json')),
    travelSha256: await sha256(
      join(options.dataDir, 'travel_time_matrix.json'),
    ),
  };
  const jsonl = (rows) =>
    rows.map((row) => JSON.stringify(row) + '\n').join('');
  // Written after every request: a run that is killed keeps what it finished.
  const save = async (plan, calls, row) => {
    plans.push(plan);
    toolLog.push(...calls);
    report.push(row);
    await appendFile(toolLogPath, jsonl(calls));
    await appendFile(plansPath, jsonl([plan]));
    const count = (by) =>
      report.filter(({ plannedBy }) => plannedBy === by).length;
    const tokens = report.reduce(
      (sum, row) => ({
        input: sum.input + row.usage.inputTokens,
        output: sum.output + row.usage.outputTokens + row.usage.thinkingTokens,
      }),
      { input: 0, output: 0 },
    );
    await writeFile(
      join(options.outDir, 'run-report.json'),
      JSON.stringify(
        {
          model: options.modelName ?? null,
          startedFrom,
          pricing: {
            source:
              'https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite',
            formula:
              'inputTokens * 0.30 / 1e6 + (outputTokens + thinkingTokens) * 2.50 / 1e6 USD',
            note: 'Measured tokens at paid-tier rates; not an invoice.',
          },
          totals: {
            inputTokens: tokens.input,
            outputAndThinkingTokens: tokens.output,
            plannedBy: {
              model: count('model'),
              backend: count('backend'),
              nobody: count(null),
            },
            usd: (tokens.input * 0.3 + tokens.output * 2.5) / 1e6,
          },
          requests: report,
        },
        null,
        2,
      ) + '\n',
    );
  };
  for (const [index, request] of requests.entries()) {
    if (index > 0 && options.pauseMs)
      await new Promise((done) => setTimeout(done, options.pauseMs));
    const started = clock();
    let context;
    let reader;
    let wetHours;
    try {
      context = evalContext(request);
      const weather = toInternalWeather(weatherFile, context.asOf);
      wetHours = wetHoursOf(weather, context.asOf);
      reader = createClassDataReader(options.dataDir, {
        groups: [context.group],
        weather,
      });
    } catch (caught) {
      // One request that cannot be read must not cost the others their plans.
      const unread = {
        requestId: request?.id,
        stops: [],
        perPersonCost: {},
        toolCalls: 0,
        seconds: 0,
      };
      await save(unread, [], {
        requestId: request?.id,
        status: 'error',
        plannedBy: null,
        warning: null,
        stopReason: null,
        repairRounds: null,
        toolCalls: 0,
        seconds: 0,
        error: publicError(caught),
        usage: { ...NO_USAGE },
      });
      continue;
    }
    /** @type {{ toolCalls: number, toolLog: any[], candidates?: any[] }} */
    let progress = { toolCalls: 0, toolLog: [] };
    const usage = { ...NO_USAGE };
    const model = {
      generate: async (input) => {
        let response;
        try {
          response = await options.model.generate(input);
        } catch (error) {
          usage.providerRequests += error?.providerRequestAttempts ?? 1;
          throw error;
        }
        usage.providerRequests += response?.providerRequestAttempts ?? 1;
        const meta = response?.usageMetadata;
        if (meta) {
          usage.inputTokens += meta.promptTokenCount ?? 0;
          usage.outputTokens += meta.candidatesTokenCount ?? 0;
          usage.thinkingTokens += meta.thoughtsTokenCount ?? 0;
        }
        return response;
      },
    };
    let result = null;
    let error = null;
    try {
      const shortlist = await shortlistFor(reader, context.days, wetHours);
      result = await runAgent({
        // As in the web app, the request owns the day frame and start.
        tools: keepDayFrame(
          createTools({
            reader: { ...reader, listPlaces: async () => shortlist },
            session: context.session,
            now: () => context.now,
          }),
          context.days,
        ),
        model,
        request: context.publicRequest,
        memberScoring: true,
        retimeFrame: true,
        getTravelTime: (from, to) => reader.getTravelTime(from, to),
        wetHours,
        // No person is at the keyboard: the command keeps every proposed
        // candidate, standing in for the web app's candidate confirmation.
        candidateConfirmation: true,
        onProgress: (update) => {
          progress = { ...progress, ...update };
        },
        limits,
      });
    } catch (caught) {
      error = publicError(caught);
    }
    const calls = result?.toolLog ?? progress.toolLog ?? [];
    const toolCalls = result?.toolCalls ?? progress.toolCalls ?? calls.length;
    const { plan, by } = await finishPlan(
      context,
      reader,
      wetHours,
      result?.plan ?? null,
      (progress.candidates ?? []).map(({ id }) => id),
    ).catch((caught) => {
      error ??= publicError(caught);
      return { plan: null, by: null };
    });
    const cost = await calculatePlanCost(
      reader,
      context.session,
      plan ?? { days: [] },
    );
    const perPersonCost = Object.fromEntries(
      cost.perMember.map(({ memberRef, amountVnd }) => [memberRef, amountVnd]),
    );
    const seconds = Math.round((clock() - started) / 100) / 10;
    const written = {
      requestId: context.requestId,
      stops: plan ? planToStops(plan, context.memberIds) : [],
      perPersonCost,
      toolCalls,
      seconds,
    };
    const logged = calls.map((entry, index) => ({
      requestId: context.requestId,
      seq: index + 1,
      tool: entry.name,
      args: evalToolArgs(entry.name, entry.args, context.memberIds),
      by: entry.source === 'backend' ? 'backend' : 'model',
      ...(entry.error ? { error: entry.error.code } : {}),
    }));
    await save(written, logged, {
      requestId: context.requestId,
      status: result?.status ?? 'error',
      plannedBy: by,
      warning:
        result?.stopReason === 'timeout'
          ? `Agent stopped after ${limits.timeoutMs / 1000} seconds.`
          : (result?.warning ?? null),
      stopReason: result?.stopReason ?? null,
      repairRounds: result?.repairRounds ?? null,
      toolCalls,
      seconds,
      ...(error ? { error } : {}),
      usage,
    });
  }

  return { plans, toolLog, report };
}
