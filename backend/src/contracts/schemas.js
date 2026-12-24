// JSON Schema draft-07. All object boundaries reject undeclared fields.
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const array = (items, minItems = 0) => ({ type: 'array', items, minItems });
const text = { type: 'string', minLength: 1, maxLength: 200 };
const id = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' };
const slug = {
  type: 'string',
  pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  maxLength: 64,
};
const integer = (minimum, maximum = Number.MAX_SAFE_INTEGER) => ({
  type: 'integer',
  minimum,
  maximum,
});
const money = integer(0);
const date = { type: 'string', format: 'date' };
const startMinute = integer(0, 1439);
const endMinute = integer(1, 1440);
// Closing times belong to the opening weekday, including after midnight.
const interval = object({ startMinute, endMinute: integer(1, 2880) });
const openingHours = {
  type: 'array',
  minItems: 7,
  maxItems: 7,
  items: Array.from({ length: 7 }, (_, i) =>
    object({
      weekday: { const: i + 1 },
      intervals: array(interval),
    }),
  ),
  additionalItems: false,
};
const menuItem = object(
  {
    id,
    name: text,
    priceVnd: money,
    checked: { const: true },
    kind: { enum: ['ticket', 'food', 'drink', 'service'] },
  },
  ['id', 'name', 'priceVnd', 'checked'],
);
const menu = { ...array(menuItem, 1), maxItems: 8 };
const placeFields = {
  id,
  name: text,
  type: slug,
  district: slug,
  city: { const: 'ho-chi-minh-city' },
  priceLevel: integer(1, 4),
  indoor: { type: 'boolean' },
  ticketPriceVnd: money,
  checked: { const: true },
  openingHours,
};
export const placeLocationSchema = object({
  latitude: { type: 'number', minimum: -90, maximum: 90 },
  longitude: { type: 'number', minimum: -180, maximum: 180 },
  precision: { enum: ['poi', 'street'] },
});
const placeMetadata = {
  location: placeLocationSchema,
  address: { type: 'string', minLength: 1, maxLength: 1000 },
  typicalDurationMinutes: integer(1, 1440),
};
export const placeSchema = object({ ...placeFields, ...placeMetadata, menu }, [
  ...Object.keys(placeFields),
  'menu',
]);
export const sessionSchema = object({ userId: id, groupId: id });
const member = object({
  userId: id,
  memberRef: id,
  capVnd: money,
  interests: array(text),
  visitedPlaceIds: array(id),
});
const group = object({ id, totalBudgetVnd: money, members: array(member, 1) });
const profile = object({
  members: array(
    object({
      memberRef: id,
      interests: array(text),
      visitedPlaceIds: array(id),
    }),
    1,
  ),
});
const weather = object({
  forecastIssuedAt: { type: 'string', format: 'date-time' },
  hourly: array(
    object({
      date,
      hour: integer(0, 23),
      rainProbabilityPercent: integer(0, 100),
    }),
    1,
  ),
  publicHolidays: array(object({ date, name: text })),
});
export const planSchema = object({
  days: array(
    object({
      date,
      startPlaceId: id,
      startMinute,
      endMinute,
      stops: array(
        object({
          placeId: id,
          startMinute,
          endMinute,
          items: array(
            object({ itemId: id, memberRef: id, quantity: integer(1) }),
          ),
        }),
        1,
      ),
    }),
    1,
  ),
});
const cost = object({
  currency: { const: 'VND' },
  totalVnd: money,
  perMember: array(object({ memberRef: id, amountVnd: money }), 1),
});
const validation = {
  ...object({
    valid: { type: 'boolean' },
    violations: array(
      object({
        rule: {
          enum: ['existence', 'opening-hours', 'travel-gap', 'budget', 'rain'],
        },
        detail: text,
      }),
    ),
  }),
  oneOf: [
    { properties: { valid: { const: true }, violations: { maxItems: 0 } } },
    { properties: { valid: { const: false }, violations: { minItems: 1 } } },
  ],
};
export const datasetSchema = object({
  version: text,
  synthetic: { type: 'boolean' },
  timezone: { const: 'Asia/Ho_Chi_Minh' },
  places: array(placeSchema, 1),
  travelTimes: array(
    object({ fromPlaceId: id, toPlaceId: id, minutes: integer(0) }),
    1,
  ),
  weather,
  groups: array(group),
});

// Only shape validation here. The five business rules remain the validator task.
export const toolSchemas = {
  // A fixed marker for the authenticated session, never a member selector.
  get_profile: { args: object({ member: { const: 'self' } }), result: profile },
  search_places: {
    args: {
      ...object(
        {
          type: slug,
          district: slug,
          priceLevel: integer(1, 4),
          date,
          atMinute: startMinute,
        },
        [],
      ),
      dependencies: { date: ['atMinute'], atMinute: ['date'] },
    },
    result: object({
      datasetVersion: text,
      places: array(
        object({ ...placeFields, ...placeMetadata }, Object.keys(placeFields)),
      ),
    }),
  },
  get_menu: {
    args: object({ placeId: id }),
    result: object({ placeId: id, ticketPriceVnd: money, items: menu }),
  },
  get_travel_time: {
    args: object({ fromPlaceId: id, toPlaceId: id }),
    result: object({ minutes: integer(0) }),
  },
  get_weather: { args: object({ date }), result: weather },
  compute_cost: { args: object({ plan: planSchema }), result: cost },
  validate_plan: { args: object({ plan: planSchema }), result: validation },
};
