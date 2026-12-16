// Fakes for the fixed-rule tests. The tools check nothing themselves and only
// record that they ran, so a test turns red when the agent's own check is
// removed. The real tools check their arguments again, which would hide that.
import { createMockDataReader } from '../../src/data/mock.js';

export const COST = {
  currency: 'VND',
  totalVnd: 120_000,
  perMember: [{ memberRef: 'member-1', amountVnd: 120_000 }],
};

export const places = await createMockDataReader().listPlaces();

/** @param {Record<string, Function>} [overrides] */
export function recordingTools(overrides = {}) {
  /** @type {{name: string, args: any}[]} */
  const ran = [];
  /** @type {Record<string, Function>} */
  const answers = {
    get_profile: () => ({ members: [] }),
    search_places: () => ({ places: [] }),
    get_menu: () => ({ items: [] }),
    get_travel_time: () => ({ minutes: 5 }),
    get_weather: () => ({ hourly: [] }),
    compute_cost: () => structuredClone(COST),
    validate_plan: () => ({ valid: true, violations: [] }),
    ...overrides,
  };
  const tools = Object.fromEntries(
    Object.entries(answers).map(([name, answer]) => [
      name,
      async (args) => {
        ran.push({ name, args });
        return answer(args);
      },
    ]),
  );
  return { ran, tools };
}

/** Gives the replies in order, then repeats the last one.
 * @param {...object} replies */
export function scriptedModel(...replies) {
  /** @type {any[]} */
  const requests = [];
  return {
    requests,
    generate: async (request) => {
      requests.push(structuredClone({ ...request, signal: undefined }));
      return replies[Math.min(requests.length, replies.length) - 1];
    },
  };
}

export const say = (text) => ({
  candidates: [{ content: { parts: [{ text }] } }],
});
export const sayPlan = (plan) => say(JSON.stringify({ plan }));
export const ask = (...calls) => ({
  candidates: [
    {
      content: {
        parts: calls.map(([name, args]) => ({ functionCall: { name, args } })),
      },
    },
  ],
});

/** Options for a run whose places the user has already confirmed. */
export const confirmed = () => ({
  request: {},
  candidateConfirmation: true,
  confirmedCandidates: structuredClone(places),
});
