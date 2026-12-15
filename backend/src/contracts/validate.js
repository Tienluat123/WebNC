import Ajv from 'ajv';
import {
  datasetSchema,
  planSchema,
  sessionSchema,
  toolSchemas,
} from './schemas.js';

const ajv = new Ajv({ allErrors: true, jsonPointers: true, format: 'full' });
const datasetValidator = ajv.compile(datasetSchema);
const planValidator = ajv.compile(planSchema);
const sessionValidator = ajv.compile(sessionSchema);
const tools = new Map(
  Object.entries(toolSchemas).map(([name, schemas]) => [
    name,
    {
      args: ajv.compile(schemas.args),
      result: ajv.compile(schemas.result),
    },
  ]),
);

export class SchemaValidationError extends Error {
  /** @param {string} boundary @param {import('ajv').ErrorObject[]} errors */
  constructor(boundary, errors) {
    super(`Invalid ${boundary}`);
    this.code = 'INVALID_SCHEMA';
    // Do not include payloads, schema property values, secrets or model output.
    this.issues = errors.map(({ dataPath, keyword }) => ({
      path: dataPath || '/',
      keyword,
    }));
  }
}

/** @param {import('ajv').ValidateFunction} validate @param {string} boundary @param {unknown} value */
function assertSchema(validate, boundary, value) {
  if (!validate(value))
    throw new SchemaValidationError(boundary, validate.errors || []);
}

/** @param {unknown} value @returns {import('./types.ts').Dataset} */
export function parseDataset(value) {
  assertSchema(datasetValidator, 'dataset', value);
  return /** @type {import('./types.ts').Dataset} */ (value);
}

/** @param {unknown} value @returns {import('./types.ts').Plan} */
export function parsePlan(value) {
  assertSchema(planValidator, 'plan', value);
  return /** @type {import('./types.ts').Plan} */ (value);
}

/** @param {unknown} value @returns {import('./types.ts').SessionContext} */
export function parseSession(value) {
  assertSchema(sessionValidator, 'session context', value);
  return /** @type {import('./types.ts').SessionContext} */ (value);
}

/** @param {string} name */
function tool(name) {
  const validators = tools.get(name);
  if (!validators)
    throw new SchemaValidationError('tool name', [
      { keyword: 'enum', dataPath: '/', schemaPath: '', params: {} },
    ]);
  return validators;
}

/**
 * @template {import('./types.ts').ToolName} T
 * @param {T} name @param {unknown} value
 * @returns {import('./types.ts').ToolArgs[T]}
 */
export function parseToolArgs(name, value) {
  assertSchema(tool(name).args, 'tool arguments', value);
  return /** @type {import('./types.ts').ToolArgs[T]} */ (value);
}

/**
 * @template {import('./types.ts').ToolName} T
 * @param {T} name @param {unknown} value
 * @returns {import('./types.ts').ToolResults[T]}
 */
export function parseToolResult(name, value) {
  assertSchema(tool(name).result, 'tool result', value);
  return /** @type {import('./types.ts').ToolResults[T]} */ (value);
}
