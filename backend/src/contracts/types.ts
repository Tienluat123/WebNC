// Internal PA3 v1 format; adapt the published class data/CLI format separately.
export interface OpeningDay {
  weekday: number; // ISO weekday: Monday=1, Sunday=7.
  intervals: { startMinute: number; endMinute: number }[];
}

export interface MenuItem {
  id: string;
  name: string;
  priceVnd: number;
  checked: true;
  kind?: 'ticket' | 'food' | 'drink' | 'service';
}

export interface Place {
  id: string;
  name: string; // Place names are public; personal names are excluded.
  type: string;
  district: string;
  city: 'ho-chi-minh-city';
  priceLevel: number;
  indoor: boolean;
  ticketPriceVnd: number;
  checked: true;
  openingHours: OpeningDay[];
  menu: MenuItem[];
  location?: {
    latitude: number;
    longitude: number;
    precision: 'poi' | 'street';
  };
  address?: string;
  typicalDurationMinutes?: number;
}

export type PlaceSummary = Omit<Place, 'menu'>;

export interface SessionContext {
  userId: string;
  groupId: string;
}

export interface Group {
  id: string;
  totalBudgetVnd: number;
  members: {
    userId: string; // Backend only. Never copy this group object to the model.
    memberRef: string; // Opaque alias used for item allocations, not data access.
    capVnd: number;
    interests: string[];
    visitedPlaceIds: string[];
  }[];
}

export interface Profile {
  members: {
    memberRef: string;
    interests: string[];
    visitedPlaceIds: string[];
  }[];
}

export interface Weather {
  forecastIssuedAt: string;
  hourly: { date: string; hour: number; rainProbabilityPercent: number }[];
  publicHolidays: { date: string; name: string }[];
}

export interface Plan {
  days: {
    date: string;
    startPlaceId: string;
    startMinute: number;
    endMinute: number;
    stops: {
      placeId: string;
      startMinute: number;
      endMinute: number;
      items: { itemId: string; memberRef: string; quantity: number }[];
    }[];
  }[];
}

export interface Cost {
  currency: 'VND';
  totalVnd: number;
  perMember: { memberRef: string; amountVnd: number }[];
}

export type ValidatorRule =
  'existence' | 'opening-hours' | 'travel-gap' | 'budget' | 'rain';

export interface ValidationResult {
  valid: boolean;
  violations: { rule: ValidatorRule; detail: string }[];
}

export interface Dataset {
  version: string;
  synthetic: boolean;
  timezone: 'Asia/Ho_Chi_Minh';
  places: Place[];
  travelTimes: { fromPlaceId: string; toPlaceId: string; minutes: number }[];
  weather: Weather;
  groups: Group[];
}

export interface ToolArgs {
  get_profile: Record<string, never>;
  search_places: {
    type?: string;
    district?: string;
    priceLevel?: number;
    date?: string;
    atMinute?: number;
  };
  get_menu: { placeId: string };
  get_travel_time: { fromPlaceId: string; toPlaceId: string };
  get_weather: { date: string };
  compute_cost: { plan: Plan };
  validate_plan: { plan: Plan };
}

export interface ToolResults {
  get_profile: Profile;
  search_places: { datasetVersion: string; places: PlaceSummary[] };
  get_menu: { placeId: string; ticketPriceVnd: number; items: MenuItem[] };
  get_travel_time: { minutes: number };
  get_weather: Weather;
  compute_cost: Cost;
  validate_plan: ValidationResult;
}

export type ToolName = keyof ToolArgs;

export interface DataReader {
  readonly info: {
    version: string;
    synthetic: boolean;
    timezone: 'Asia/Ho_Chi_Minh';
  };
  listPlaces(): Promise<Place[]>;
  getPlace(placeId: string): Promise<Place>;
  getPlaceDescription?(placeId: string): Promise<string | null>;
  getTravelTime(fromPlaceId: string, toPlaceId: string): Promise<number>;
  getWeather(date: string): Promise<Weather>;
  getGroup(session: SessionContext): Promise<Group>;
  getProfile(session: SessionContext): Promise<Profile>;
}
