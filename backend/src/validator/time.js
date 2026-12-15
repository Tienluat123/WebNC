export const DAY_MS = 86400000;
export const MINUTES_PER_DAY = 1440;

const localDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** @param {string} date */
export const dateNumber = (date) => Date.parse(`${date}T00:00:00Z`);

/** Compare Vietnam calendar days, independent of the server timezone.
 * @param {number} instant */
export const localDateNumber = (instant) =>
  dateNumber(localDate.format(instant));
