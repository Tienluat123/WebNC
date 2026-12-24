import Ajv from 'ajv';
import { createProfileTool } from '../tools/profile.js';
import { modelScoreSchema } from './schemas.js';

const valid = new Ajv({ allErrors: true }).compile(modelScoreSchema);
const system = [
  'Score travel companion compatibility only from the supplied get_profile JSON tool result.',
  'Use self as the viewer. Compare self with every match alias, using interests only.',
  'Return exactly one integer score from 0 to 100 for each match alias. Do not score self.',
  'Return only JSON: {"matches":[{"memberRef":"match-1","score":80}]} with no extra fields.',
  'Do not infer identities or request names, emails, IDs, locations, money or other tools.',
].join('\n');

/** @param {import('./types.ts').CompanionModel} model
 * @param {import('./types.ts').CompanionPreference} self
 * @param {import('./types.ts').CompanionCandidate[]} candidates */
export async function scoreCompanions(model, self, candidates) {
  const aliases = candidates.map((_, index) => `match-${index + 1}`);
  const profileTool = createProfileTool(async () => ({
    members: [
      {
        memberRef: 'self',
        interests: [...self.interests],
        visitedPlaceIds: [],
      },
      ...candidates.map((candidate, index) => ({
        memberRef: aliases[index],
        interests: [...candidate.interests],
        visitedPlaceIds: [],
      })),
    ],
  }));
  const profile = await profileTool({ member: 'self' });
  const signal = AbortSignal.timeout(30_000);
  let onAbort;
  try {
    const response = await Promise.race([
      model.generate({
        system,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: JSON.stringify({ tool: 'get_profile', result: profile }),
              },
            ],
          },
        ],
        tools: [],
        signal,
      }),
      new Promise((_, reject) => {
        onAbort = () => reject(new Error('Scoring deadline exceeded.'));
        signal.addEventListener('abort', onAbort, { once: true });
      }),
    ]);
    const value = /** @type {any} */ (response);
    const parts = value?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts) && parts.some((part) => part?.functionCall))
      throw Error('Unexpected tool request.');
    let text = typeof value?.text === 'string' ? value.text : null;
    if (
      text === null &&
      Array.isArray(parts) &&
      parts.every((part) => typeof part?.text === 'string')
    )
      text = parts.map((part) => part.text).join('');
    if (typeof text !== 'string' || text.length > 10_000)
      throw Error('Invalid score response.');
    let document = text.trim();
    if (document.startsWith('```')) {
      const line = document.indexOf('\n');
      const header = document.slice(0, line).trim().toLowerCase();
      if (
        line < 0 ||
        !['```', '```json'].includes(header) ||
        !document.endsWith('```')
      )
        throw Error('Invalid score response.');
      document = document.slice(line + 1, -3).trim();
    }
    const parsed = JSON.parse(document);
    if (
      !valid(parsed) ||
      parsed.matches.length !== aliases.length ||
      new Set(parsed.matches.map((row) => row.memberRef)).size !==
        aliases.length ||
      parsed.matches.some((row) => !aliases.includes(row.memberRef))
    )
      throw Error('Invalid score response.');
    return new Map(parsed.matches.map((row) => [row.memberRef, row.score]));
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}
