const DISTRICT_LABEL: Record<string, string> = {
  'quan-1': 'Quận 1',
  'quan-3': 'Quận 3',
  'quan-4': 'Quận 4',
  'quan-5': 'Quận 5',
  'quan-6': 'Quận 6',
  'quan-7': 'Quận 7',
  'quan-8': 'Quận 8',
  'quan-10': 'Quận 10',
  'quan-11': 'Quận 11',
  'binh-thanh': 'Bình Thạnh',
  'binh-tan': 'Bình Tân',
  'can-gio': 'Cần Giờ',
  'cu-chi': 'Củ Chi',
  'go-vap': 'Gò Vấp',
  'phu-nhuan': 'Phú Nhuận',
  'thu-duc': 'Thủ Đức',
  'thu-duc-quan-2': 'Thủ Đức (Quận 2)',
  'thu-duc-quan-9': 'Thủ Đức (Quận 9)',
  'tan-binh': 'Tân Bình',
  'tan-phu': 'Tân Phú',
};

const TYPE_LABEL: Record<string, string> = {
  museum: 'Bảo tàng',
  landmark: 'Địa danh & công trình',
  'religious-site': 'Chùa, nhà thờ, đền',
  'park-nature': 'Công viên & thiên nhiên',
  entertainment: 'Vui chơi giải trí',
  'art-culture': 'Nghệ thuật & show',
  'shopping-mall': 'Trung tâm thương mại',
  market: 'Chợ',
  'street-food': 'Ăn vặt & quán bình dân',
  restaurant: 'Nhà hàng',
  cafe: 'Cà phê & trà',
  nightlife: 'Bar & về đêm',
};

export function districtLabel(slug: string): string {
  return DISTRICT_LABEL[slug] ?? slug;
}

export function typeLabel(slug: string): string {
  return TYPE_LABEL[slug] ?? slug;
}

export const PRICE_LEVEL_LABEL: Record<number, string> = {
  1: '< 50k',
  2: '50 – 150k',
  3: '150 – 400k',
  4: '> 400k',
};

const dayFormat = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
// A plan date has no time zone, so it is read and shown in UTC.
export function dayLabel(date: string) {
  return dayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** Name and domain apart, so a narrow header can cut the domain first. */
export function emailParts(email: string): [string, string] {
  const at = email.lastIndexOf('@');
  return at < 0 ? [email, ''] : [email.slice(0, at), email.slice(at)];
}

/** The letter shown for an account: the first letter or digit of its name. */
export function accountInitial(email: string | null): string {
  const [name] = emailParts(email ?? '');
  return /[\p{L}\p{N}]/u.exec(name)?.[0].toLocaleUpperCase('vi-VN') ?? '?';
}

/** The short group code shown in the group list and the header. */
export const groupCode = (groupId: string) => groupId.slice(0, 8);
export const runCode = (runId: string) => runId.slice(0, 8);
