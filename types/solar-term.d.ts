export interface SolarTermInfo {
  term: string;
  slug: string;
}

export interface BeijingYmd {
  year: number;
  month: number;
  day: number;
  key: string;
}

export type TraditionalFestivalId =
  | 'fest-spring'
  | 'fest-lantern'
  | 'fest-dragon'
  | 'fest-midautumn';

export const SOLAR_TERMS_BY_LONGITUDE: SolarTermInfo[];
export const SOLAR_TERMS: SolarTermInfo[];
export const FESTIVAL_TABLE_2020_2060: Readonly<Record<number, readonly [string, string, string]>>;

export function getSolarApparentLongitude(jde: number): number;
export function getBeijingYmd(date?: Date): BeijingYmd;
export function getTraditionalFestivalFromYmd(
  year: number,
  month: number,
  day: number
): TraditionalFestivalId | null;
export function getTraditionalFestival(date?: Date): TraditionalFestivalId | null;
export function getSolarTerm(date?: Date): string;
export function getSolarTermFromYmd(year: number, month: number, day: number): string;
export function getSolarTermSlug(term: string): string;
export function getSolarTermBySlug(slug: string): string | null;
