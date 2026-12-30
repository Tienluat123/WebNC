/**
 * Vietnam's 2027 public-holiday dates.
 *
 * Official sources:
 * - Ministry of Home Affairs Notice 11483/TB-BNV (2026-10-09), 2027 Tết and
 *   National Day schedules: https://moha.gov.vn/bo-truong/tin-tuc/thong-bao-lich-nghi-tet-am-lich-va-le-quoc-khanh-nam-2027---id19741
 * - Government News, 2027 statutory holidays under the amended Labor Code:
 *   https://en.baochinhphu.vn/viet-nam-to-have-13-annual-public-holidays-with-full-pay-from-2027-111261121140402201.htm
 *
 * The seven-day Tết span is the official public-sector schedule; reporting a
 * holiday does not imply that any particular place is closed.
 */
export const VIETNAM_PUBLIC_HOLIDAYS_2027 = Object.freeze(
  [
    { date: '2027-01-01', name: 'Tết Dương lịch' },
    ...['04', '05', '06', '07', '08', '09', '10'].map((day) => ({
      date: `2027-02-${day}`,
      name: 'Tết Nguyên đán',
    })),
    { date: '2027-04-16', name: 'Giỗ Tổ Hùng Vương' },
    {
      date: '2027-04-30',
      name: 'Ngày Giải phóng miền Nam, thống nhất đất nước',
    },
    { date: '2027-05-01', name: 'Ngày Quốc tế Lao động' },
    {
      date: '2027-07-27',
      name: 'Ngày Tổ quốc tri ân - Ngày Thương binh, liệt sĩ',
    },
    { date: '2027-09-02', name: 'Ngày Quốc khánh' },
    { date: '2027-09-03', name: 'Ngày nghỉ Quốc khánh' },
    { date: '2027-11-24', name: 'Ngày Văn hóa Việt Nam' },
  ].map((holiday) => Object.freeze(holiday)),
);

/** Return supplied and official holidays for one requested date, without duplicates.
 * @param {string} date
 * @param {{date:string,name:string}[]} [supplied]
 * @returns {{date:string,name:string}[]}
 */
export function holidaysForDate(date, supplied = []) {
  const matches = [
    ...supplied.filter((holiday) => holiday.date === date),
    ...VIETNAM_PUBLIC_HOLIDAYS_2027.filter((holiday) => holiday.date === date),
  ];
  return [
    ...new Map(
      matches.map((holiday) => [`${holiday.date}:${holiday.name}`, holiday]),
    ).values(),
  ].map(({ date: holidayDate, name }) => ({
    date: holidayDate,
    name,
  }));
}
