import { SearchMoonPhase, MakeTime, Seasons, type SeasonInfo } from "astronomy-engine";
import {
  countNewMoonsBetween,
  getAnchorDate,
  isCiallosLunation,
  isCiallosForDate,
  findNextNewMoon,
} from "./colignyCalendar";

/* ───────────────────────────────────────────────────────────
   Luna Sol Ray Dial Season, Live New Moon Computation
   Threshold Cosmology. Cantlos is the 12/0 gate.
   Anchor: March 26, 5 CE, New Moon Solar Eclipse in Aries
   ─────────────────────────────────────────────────────────── */

export type Hemisphere = "northern" | "southern";

export type ThresholdRay = {
  fromRay: string;
  fromColor: string;
  toRay: string;
  toColor: string;
};

export type ColignyMonth = {
  position: number | "12/0";
  name: string;
  meaning: string;
  fromSign: string;
  toSign: string;
  thresholdRays: ThresholdRay;
  daysLabel: "MAT" | "ANMAT";
  /** Ecliptic longitude (degrees) of the threshold = start of the "to" sign */
  thresholdEclipticDeg: number;
};

export type WheelGate = {
  name: string;
  celticName: string;
  meaning: string;
  rayName: string;
  rayColor: string;
  date: Date;
  daysUntil: number;
  /** Traditional Gregorian threshold date (cross-quarter festivals only) */
  traditionalDate?: Date;
  /** Days until the traditional threshold (cross-quarter festivals only) */
  traditionalDaysUntil?: number;
};

export type LunaSolSeasonInfo = {
  lunaSolYear: number;
  currentMonth: ColignyMonth;
  currentGate: WheelGate;
  nextGate: WheelGate;
  allGates: WheelGate[];
  hemisphere: Hemisphere;
  ciallosActive: boolean;
  ciallosYearInCycle: number;
  daysDrifted: number;
  synodicMonthsSinceAnchor: number;
  nextNewMoon: Date;
};

export const LS_EPOCH_YEAR_CE = 5;
export const SYNODIC_MONTH_DAYS = 29.530588853;
export const SOLAR_YEAR_DAYS = 365.24219;
export const DRIFT_PER_YEAR = SOLAR_YEAR_DAYS - 12 * SYNODIC_MONTH_DAYS; // ~10.89 days

/* ── Anchor: March 26, 5 CE New Moon ──
   astronomy-engine verified: Sun at 5.55° Aries, Moon phase New,
   Moon ecliptic latitude 0.081° (solar eclipse conditions).
   This is the 12/0 gate itself. ── */
const ANCHOR_DATE = new Date(Date.UTC(2005, 2, 26));
ANCHOR_DATE.setUTCFullYear(5);

function normalizeLon(deg: number): number {
  return ((deg % 360) + 360) % 360;
}
void normalizeLon;

/* ── The 12 Coligny months as thresholds — CANONICAL ORDER ──
   Index 0 = Samonios (1), through Index 11 = Cantlos (12/0).
   Signs follow the zodiac wheel counter-clockwise from Aquarius/Pisces cusp.
   These are the traditional associations, not real-time Luna positions. ── */
export const COLIGNY_MONTHS: ColignyMonth[] = [
  {
    position: 1,
    name: "Samonios",
    meaning: "Initiation dissolving into essence, the first spark becoming the art of what is",
    fromSign: "Aquarius",
    toSign: "Pisces",
    thresholdRays: { fromRay: "Red", fromColor: "#ef4444", toRay: "Orange", toColor: "#f97316" },
    daysLabel: "MAT",
    thresholdEclipticDeg: 330,
  },
  {
    position: 2,
    name: "Dumannios",
    meaning: "Essence gathering into sovereignty, the inner craft of knowing one's will",
    fromSign: "Capricorn",
    toSign: "Aquarius",
    thresholdRays: { fromRay: "Orange", fromColor: "#f97316", toRay: "Yellow", toColor: "#facc15" },
    daysLabel: "ANMAT",
    thresholdEclipticDeg: 300,
  },
  {
    position: 3,
    name: "Rivros",
    meaning: "Sovereignty remembering union, will flowing into the belonging it serves",
    fromSign: "Sagittarius",
    toSign: "Capricorn",
    thresholdRays: { fromRay: "Yellow", fromColor: "#facc15", toRay: "Green", toColor: "#22c55e" },
    daysLabel: "MAT",
    thresholdEclipticDeg: 270,
  },
  {
    position: 4,
    name: "Anagantios",
    meaning: "Union deepening into harmony, belonging becoming the voice of the heart",
    fromSign: "Scorpio",
    toSign: "Sagittarius",
    thresholdRays: { fromRay: "Green", fromColor: "#22c55e", toRay: "Turquoise", toColor: "#2dd4bf" },
    daysLabel: "ANMAT",
    thresholdEclipticDeg: 240,
  },
  {
    position: 5,
    name: "Ogronios",
    meaning: "Harmony sharpening into expression, the heart's voice becoming sacred craft",
    fromSign: "Libra",
    toSign: "Scorpio",
    thresholdRays: { fromRay: "Turquoise", fromColor: "#2dd4bf", toRay: "Blue", toColor: "#3b82f6" },
    daysLabel: "MAT",
    thresholdEclipticDeg: 210,
  },
  {
    position: 6,
    name: "Cutios",
    meaning: "Expression meeting perception, sacred craft opening into discernment",
    fromSign: "Leo",
    toSign: "Virgo",
    thresholdRays: { fromRay: "Blue", fromColor: "#3b82f6", toRay: "Indigo", toColor: "#6366f1" },
    daysLabel: "MAT",
    thresholdEclipticDeg: 150,
  },
  {
    position: 7,
    name: "Giamonios",
    meaning: "Perception dissolving into integration, discernment transmuting through love",
    fromSign: "Virgo",
    toSign: "Libra",
    thresholdRays: { fromRay: "Indigo", fromColor: "#6366f1", toRay: "Violet", toColor: "#8b5cf6" },
    daysLabel: "ANMAT",
    thresholdEclipticDeg: 180,
  },
  {
    position: 8,
    name: "Simivisonnios",
    meaning: "Integration blooming into reunion, transmutation surrendering to the infinite embrace",
    fromSign: "Cancer",
    toSign: "Leo",
    thresholdRays: { fromRay: "Violet", fromColor: "#8b5cf6", toRay: "Magenta", toColor: "#d946ef" },
    daysLabel: "ANMAT",
    thresholdEclipticDeg: 120,
  },
  {
    position: 9,
    name: "Equos",
    meaning: "Reunion spurring toward wholeness, the Heartlight bridge remembering the complete pattern",
    fromSign: "Gemini",
    toSign: "Cancer",
    thresholdRays: { fromRay: "Magenta", fromColor: "#d946ef", toRay: "Omni", toColor: "#fafafa" },
    daysLabel: "MAT",
    thresholdEclipticDeg: 90,
  },
  {
    position: 10,
    name: "Elembivios",
    meaning: "Wholeness awakening the elemental codes, the complete pattern holding what is yet to come",
    fromSign: "Taurus",
    toSign: "Gemini",
    thresholdRays: { fromRay: "Omni", fromColor: "#fafafa", toRay: "Elemental", toColor: "#a5f3fc" },
    daysLabel: "ANMAT",
    thresholdEclipticDeg: 60,
  },
  {
    position: 11,
    name: "Edrinios",
    meaning: "Future codes opening toward ALL, the elemental pattern blessing the infinite becoming",
    fromSign: "Aries",
    toSign: "Taurus",
    thresholdRays: { fromRay: "Elemental", fromColor: "#a5f3fc", toRay: "ALL", toColor: "#7dd3fc" },
    daysLabel: "MAT",
    thresholdEclipticDeg: 30,
  },
  {
    position: "12/0",
    name: "Cantlos",
    meaning: "ALL gathering back into initiation, the infinite becoming returning to the first spark",
    fromSign: "Pisces",
    toSign: "Aries",
    thresholdRays: { fromRay: "ALL", fromColor: "#7dd3fc", toRay: "Red", toColor: "#ef4444" },
    daysLabel: "ANMAT",
    thresholdEclipticDeg: 0,
  },
];

/* ── Ciallos Intercalary Month (lunaSolSeason shape) ──
   Ciallos is month 7, inserted between Cutios (month 6) and Giamonios
   (month 8). In Ciallos years, months after Ciallos shift +1 (8-13).
   Silver Gold luminous Ray, the hue of Luna. ── */
const CIALLOS_MONTH: ColignyMonth = {
  position: 7,
  name: "Ciallos",
  meaning: "The season of exchange, Silver Gold luminosity where Luna and Sol trade breath and realign",
  fromSign: "Virgo",
  toSign: "Libra",
  thresholdRays: { fromRay: "Silver Gold", fromColor: "#C0C0E8", toRay: "Silver Gold", toColor: "#D4AF37" },
  daysLabel: "MAT",
  thresholdEclipticDeg: 180,
};

/* ── Luna Sol Year ──
   The Luna Sol Year begins at Samonios (first new moon after the spring
   equinox), NOT on January 1st. We compute the Gregorian year minus the
   epoch, then check whether Samonios has arrived yet this year. If the
   date is before Samonios, the year is one less. This preserves the
   solar year count while honoring the Coligny new year boundary. ── */
export function getLunaSolYear(date: Date): number {
  const gregorianYear = date.getUTCFullYear();
  const solarYear = gregorianYear - LS_EPOCH_YEAR_CE;

  // Find Samonios: first new moon on or after the spring equinox (~March 20)
  const equinoxApprox = new Date(Date.UTC(gregorianYear, 2, 20));
  const samoniosNM = findNextNewMoon(equinoxApprox);

  if (samoniosNM && date.getTime() < samoniosNM.date.getTime()) {
    // Before Samonios: still in the previous Luna Sol Year
    return solarYear - 1;
  }
  return solarYear;
}

/* ── Ciallos: every 3rd year ──
   The manuscript specifies Ciallos every 3rd year (lsYear % 3 === 0).
   This heals the lunar-solar drift of ~10.89 days/year.
   33-day Ciallos month: 32 full days + threshold of ~15 hours. ── */
export function getMetonicYear(year: number): number {
  // Kept for backward compatibility — returns position in 3-year cycle (1, 2, or 3)
  const lsYear = year - LS_EPOCH_YEAR_CE;
  if (lsYear <= 0) return 1;
  return ((lsYear - 1) % 3) + 1;
}

export function isCiallosYear(year: number): boolean {
  const lsYear = year - LS_EPOCH_YEAR_CE;
  if (lsYear <= 0) return false;
  return lsYear % 3 === 0;
}

export function getCiallosInfo(year: number) {
  const cyclePos = getMetonicYear(year);
  const active = cyclePos === 3;
  return {
    active,
    metonicYear: cyclePos,
    name: active ? "Ciallos" : "",
    meaning: active
      ? "The intercalary breath, time pauses so Moon and Sun may realign."
      : "",
  };
}

/**
 * Count Ciallos insertions from epoch to a given date.
 * Ciallos appears every 3rd year (lsYear % 3 === 0).
 */
export function getCiallosCountUpToDate(date: Date): number {
  const currentYear = date.getUTCFullYear();
  let count = 0;
  for (let y = LS_EPOCH_YEAR_CE; y <= currentYear; y++) {
    const lsYear = y - LS_EPOCH_YEAR_CE;
    if (lsYear > 0 && lsYear % 3 === 0) {
      count++;
    }
  }
  return count;
}

/* ── Compute New Moons from anchor using astronomy-engine ── */
function getAnchorTime() {
  return MakeTime(ANCHOR_DATE);
}

export function getNewMoonsFromAnchor(count: number): Date[] {
  const result: Date[] = [];
  let searchTime = getAnchorTime();

  for (let i = 0; i < count; i++) {
    const nm = SearchMoonPhase(0, searchTime, 40);
    if (!nm) break;
    result.push(nm.date);
    // Next search starts after this New Moon
    const nextDate = new Date(nm.date.getTime() + 24 * 60 * 60 * 1000);
    searchTime = MakeTime(nextDate);
  }

  return result;
}

/* ── Get the current Coligny month from live New Moons ──
   A month is the period between two new moons.
   The month name is determined by counting new moons from the anchor
   to the new moon that STARTED the current lunation.
   Ciallos is detected at the lunation level: the 7th lunation of
   year 3 is the Ciallos intercalary month. ── */
export function getCurrentColignyMonth(date: Date): ColignyMonth {
  const now = date.getTime();
  const anchor = getAnchorDate().getTime();

  if (now < anchor) {
    return COLIGNY_MONTHS[0];
  }

  // Find the new moon that started this lunation
  const searchTime = MakeTime(date);
  const prevNM = SearchMoonPhase(0, searchTime, -40);
  if (!prevNM) return COLIGNY_MONTHS[0];

  // Lunation-level Ciallos detection: is this lunation the Ciallos month?
  if (isCiallosLunation(prevNM.date)) {
    return CIALLOS_MONTH;
  }

  // Count actual new moons from epoch to the lunation-start NM
  // Zero mean math. Real sky only.
  const monthsElapsed = countNewMoonsBetween(getAnchorDate(), prevNM.date);
  const lunationYear = prevNM.date.getUTCFullYear();
  let previousYearsCiallos = 0;
  for (let y = LS_EPOCH_YEAR_CE; y < lunationYear; y++) {
    const lsYear = y - LS_EPOCH_YEAR_CE;
    if (lsYear > 0 && lsYear % 3 === 0) {
      previousYearsCiallos++;
    }
  }

  const inCiallosYear = isCiallosForDate(prevNM.date);
  let rawIndex = ((monthsElapsed - previousYearsCiallos) % 12 + 12) % 12;

  // In a Ciallos year, months past Ciallos (rawIndex > 6) also subtract
  // the current year's Ciallos lunation. This brings the wheel back to
  // Giamonios (index 6) so Giamonios follows Ciallos as month 8,
  // through Cantlos as month 13.
  let monthIndex: number;
  let positionShift: boolean;
  if (inCiallosYear && rawIndex > 6) {
    monthIndex = ((monthsElapsed - previousYearsCiallos - 1) % 12 + 12) % 12;
    positionShift = true;
  } else {
    monthIndex = rawIndex;
    positionShift = false;
  }

  const baseMonth = COLIGNY_MONTHS[monthIndex];
  if (positionShift) {
    return { ...baseMonth, position: (typeof baseMonth.position === "number" ? baseMonth.position : 12) + 1 };
  }
  return baseMonth;
}

/* ── Compute synodic months since anchor ── */
export function getSynodicMonthsSinceAnchor(date: Date): number {
  const now = date.getTime();
  const anchor = getAnchorDate().getTime();
  if (now < anchor) return 0;
  // Use actual new moon count, not mean math
  return countNewMoonsBetween(getAnchorDate(), date);
}

/* ── Next New Moon from a given date ── */
export function getNextNewMoon(date: Date): Date | null {
  const searchTime = MakeTime(date);
  const result = SearchMoonPhase(0, searchTime, 40);
  return result ? result.date : null;
}

/* ── Lunar Day — Luna's Own Rhythm ──
   Luna's cycle is ~29.53 days, each lunar day flowing at her pace.
   Instead of forcing Luna into 24-hour solar blocks, we divide the
   actual synodic length by the number of days in this lunation to
   get the true lunar day length. Each lunar day is exactly
   1/daysInMonth of the actual synodic cycle between two new moons.

   For Ciallos: 33 lunar days across the 33-day intercalary breath,
   each exactly 1/33 of the Ciallos synodic length.

   This frees Luna from the solar 24-hour clock entirely. Both the
   Luna Sol Date and the Luna Ray Dial use this same function, so
   they always agree. ── */

export type LunarDayInput = {
  /** Current time in ms */
  nowMs: number;
  /** Previous new moon that started this lunation */
  prevNM: Date;
  /** Next new moon that ends this lunation */
  nextNM: Date;
  /** Whether this lunation is the Ciallos intercalary month */
  isCiallos: boolean;
};

export type LunarDayResult = {
  /** Day within lunation (1-based) */
  day: number;
  /** Total days in this lunation (29 ANM, 30 MAT, 33 Ciallos) */
  daysInMonth: number;
  /** Actual synodic length in solar days */
  synodicLength: number;
  /** Length of one lunar day in ms (synodicLength / daysInMonth * 86400000) */
  lunarDayMs: number;
};

export function getLunarDay(input: LunarDayInput): LunarDayResult {
  const { nowMs, prevNM, nextNM, isCiallos } = input;
  const nmMs = prevNM.getTime();

  // Actual synodic length between the two new moons
  const synodicLength = (nextNM.getTime() - nmMs) / 86400000;

  // Days in this lunation: MAT=30, ANM=29, Ciallos=33
  const daysInMonth = isCiallos ? 33 : (synodicLength >= 29.65 ? 30 : 29);

  // Each lunar day is exactly 1/daysInMonth of the actual synodic cycle
  const lunarDayMs = (synodicLength / daysInMonth) * 86400000;

  // Lunar day (1-based): how many lunar-day-lengths have elapsed since NM
  const day = Math.max(1, Math.min(daysInMonth, Math.floor((nowMs - nmMs) / lunarDayMs) + 1));

  return { day, daysInMonth, synodicLength, lunarDayMs };
}

/* ── Luna Sol Date String ──
   Format: Month/Day/MonthTotal/Year
   - Month: current Coligny month position (1-12, or 6.5 for Ciallos displayed as 13)
   - Day: lunar day within current lunation (1-based, Luna's own rhythm)
   - MonthTotal: total days in this lunation (29 ANM, 30 MAT, 33 Ciallos)
   - Year: Luna Sol Year (CE year minus epoch year 5)
   Ciallos: 32 full days + Day 33 = Threshold Day (the rememberance
   that time is beyond linear, the transition we feel intuitively). ── */
export type LunaSolDate = {
  month: number;
  day: number;
  monthTotal: number;
  year: number;
  isCiallos: boolean;
  isThresholdDay: boolean;
  dateString: string;
  monthName: string;
};

export function getLunaSolDateString(date: Date, _solDayStart?: Date): LunaSolDate {
  void _solDayStart; // Legacy param retained for backward compatibility
  const nowMs = date.getTime();

  // Find previous and next new moons
  const prevResult = SearchMoonPhase(0, MakeTime(date), -40);
  const prevNM = prevResult?.date;
  const nextResult = SearchMoonPhase(0, MakeTime(date), 45);
  const nextNM = nextResult?.date;

  if (!prevNM || !nextNM || prevNM.getTime() > nowMs) {
    const fallbackYear = getLunaSolYear(date);
    return {
      month: 1,
      day: 1,
      monthTotal: 30,
      year: fallbackYear,
      isCiallos: false,
      isThresholdDay: false,
      dateString: "1/1/30/" + fallbackYear,
      monthName: "Samonios",
    };
  }

  // Luna Sol Year: begins at Samonios, not January 1st
  const lunaSolYear = getLunaSolYear(date);

  // Ciallos detection
  const isCiallos = isCiallosLunation(prevNM);

  // ── Lunar Day: Luna's own rhythm ──
  // Each lunar day is 1/daysInMonth of the actual synodic cycle.
  // No 24-hour solar clock — Luna's day boundary arrives at her pace.
  const { day, daysInMonth: monthTotal } = getLunarDay({ nowMs, prevNM, nextNM, isCiallos });

  // Month total and identity
  let monthPosition: number;
  let monthName: string;

  if (isCiallos) {
    // Ciallos: month 7 in the Luna Sol Date, between Cutios (6) and Giamonios (8)
    // 32 full days + Day 33 = Threshold Day = 33 total
    monthPosition = 7;
    monthName = "Ciallos";
  } else {
    // Normal month: determine position from Coligny month.
    // Use previous years' Ciallos count for raw wheel index.
    const monthsElapsed = countNewMoonsBetween(getAnchorDate(), prevNM);
    const lunationYear = prevNM.getUTCFullYear();
    let previousYearsCiallos = 0;
    for (let y = LS_EPOCH_YEAR_CE; y < lunationYear; y++) {
      const lsYear = y - LS_EPOCH_YEAR_CE;
      if (lsYear > 0 && lsYear % 3 === 0) {
        previousYearsCiallos++;
      }
    }

    const inCiallosYear = isCiallosForDate(prevNM);
    let rawIndex = ((monthsElapsed - previousYearsCiallos) % 12 + 12) % 12;

    // In a Ciallos year, months past Ciallos (rawIndex > 6) also subtract
    // the current year's Ciallos lunation so Giamonios follows Ciallos
    // as month 8, through Cantlos as month 13.
    let monthIndex: number;
    let positionShift: boolean;
    if (inCiallosYear && rawIndex > 6) {
      monthIndex = ((monthsElapsed - previousYearsCiallos - 1) % 12 + 12) % 12;
      positionShift = true;
    } else {
      monthIndex = rawIndex;
      positionShift = false;
    }

    const colignyMonth = COLIGNY_MONTHS[monthIndex];
    const basePosition = typeof colignyMonth.position === "number" ? colignyMonth.position : 12;
    monthName = colignyMonth.name;
    monthPosition = positionShift ? basePosition + 1 : basePosition;
  }

  // Threshold Day: Day 33 of Ciallos (the rememberance)
  const isThresholdDay = isCiallos && day === 33;

  const dateString = `${monthPosition}/${day}/${monthTotal}/${lunaSolYear}`;

  return {
    month: monthPosition,
    day,
    monthTotal,
    year: lunaSolYear,
    isCiallos,
    isThresholdDay,
    dateString,
    monthName,
  };
}

/* ── Current lunation with continuous progress ── */
export function getCurrentLunationProgress(date: Date): { month: ColignyMonth; progress: number } | null {
  const nowMs = date.getTime();

  // Previous New Moon: search window [now - 35d, now + 5d] — guarantees we land before now
  const searchStart = new Date(nowMs - 35 * 86400000);
  const prevResult = SearchMoonPhase(0, MakeTime(searchStart), 40);
  const prevNM = prevResult?.date;

  if (!prevNM || prevNM.getTime() > nowMs) return null;

  // Next New Moon: search forward from the current time
  const nextResult = SearchMoonPhase(0, MakeTime(date), 45);
  const nextNM = nextResult?.date;

  if (!nextNM || nextNM.getTime() <= prevNM.getTime()) return null;

  // Month identity from actual new moon count since epoch
  // Zero mean math. Real sky only.
  // Lunation-level Ciallos detection.
  let month: ColignyMonth;
  if (isCiallosLunation(prevNM)) {
    month = CIALLOS_MONTH;
  } else {
    const monthsElapsed = countNewMoonsBetween(getAnchorDate(), prevNM);
    const lunationYear = prevNM.getUTCFullYear();
    let previousYearsCiallos = 0;
    for (let y = LS_EPOCH_YEAR_CE; y < lunationYear; y++) {
      const lsYear = y - LS_EPOCH_YEAR_CE;
      if (lsYear > 0 && lsYear % 3 === 0) {
        previousYearsCiallos++;
      }
    }

    const inCiallosYear = isCiallosForDate(prevNM);
    let rawIndex = ((monthsElapsed - previousYearsCiallos) % 12 + 12) % 12;

    // In a Ciallos year, months past Ciallos also subtract the current
    // year's Ciallos lunation so Giamonios follows Ciallos as month 8.
    let monthIndex: number;
    let positionShift: boolean;
    if (inCiallosYear && rawIndex > 6) {
      monthIndex = ((monthsElapsed - previousYearsCiallos - 1) % 12 + 12) % 12;
      positionShift = true;
    } else {
      monthIndex = rawIndex;
      positionShift = false;
    }

    const baseMonth = COLIGNY_MONTHS[monthIndex];
    month = positionShift
      ? { ...baseMonth, position: (typeof baseMonth.position === "number" ? baseMonth.position : 12) + 1 }
      : baseMonth;
  }

  // Continuous progress through this actual lunation: 0 = prevNM, 1 = nextNM
  const durationMs = nextNM.getTime() - prevNM.getTime();
  if (durationMs <= 0) return null;
  const elapsedMs = nowMs - prevNM.getTime();
  const progress = Math.max(0, Math.min(1, elapsedMs / durationMs));

  return { month, progress };
}

/* ── Seasonal events cache ──
   Seasons() from astronomy-engine is pure for a given year.
   Cache results to avoid recomputation on every tick. */
const _seasonsCache = new Map<number, SeasonInfo>();

function getCachedSeasons(year: number): SeasonInfo {
  let cached = _seasonsCache.get(year);
  if (!cached) {
    cached = Seasons(year);
    _seasonsCache.set(year, cached);
  }
  return cached;
}

/* ── Wheel of the Year gates ── */
function midpoint(a: Date, b: Date): Date {
  return new Date((a.getTime() + b.getTime()) / 2);
}

export function computeWheelGates(date: Date, hemisphere: Hemisphere): WheelGate[] {
  const year = date.getUTCFullYear();
  const seasons = getCachedSeasons(year);
  const seasonsPrev = getCachedSeasons(year - 1);
  const { mar_equinox, jun_solstice, sep_equinox, dec_solstice } = seasons;

  const gates = [
    {
      name: "Imbolc",
      celticName: "Imbolg",
      meaning: "The first milk, awakening from winter's dream",
      rayName: "Elemental",
      rayColor: "#a5f3fc",
      date: midpoint(seasonsPrev.dec_solstice.date, mar_equinox.date),
      traditionalDate: new Date(year, 1, 1),
    },
    {
      name: "Vernal Equinox",
      celticName: "Ostara",
      meaning: "The balance point, day and night in sacred union. The 12/0 gate.",
      rayName: "Red",
      rayColor: "#ef4444",
      date: mar_equinox.date,
    },
    {
      name: "Beltane",
      celticName: "Bealtaine",
      meaning: "The bright fire, the gate of summer opens",
      rayName: "Orange",
      rayColor: "#f97316",
      date: midpoint(mar_equinox.date, jun_solstice.date),
      traditionalDate: new Date(year, 4, 1),
    },
    {
      name: "Summer Solstice",
      celticName: "Litha",
      meaning: "The Sun stands still, the longest day",
      rayName: "Yellow",
      rayColor: "#facc15",
      date: jun_solstice.date,
    },
    {
      name: "Lughnasadh",
      celticName: "Lughnasadh",
      meaning: "The first harvest, the sacred gathering",
      rayName: "Turquoise",
      rayColor: "#2dd4bf",
      date: midpoint(jun_solstice.date, sep_equinox.date),
      traditionalDate: new Date(year, 7, 1),
    },
    {
      name: "Autumnal Equinox",
      celticName: "Mabon",
      meaning: "The second balance, gratitude and release",
      rayName: "Indigo",
      rayColor: "#6366f1",
      date: sep_equinox.date,
    },
    {
      name: "Samhain",
      celticName: "Samhain",
      meaning: "The veil thins, the ancestors draw near, the wheel turns within",
      rayName: "Violet",
      rayColor: "#8b5cf6",
      date: midpoint(sep_equinox.date, dec_solstice.date),
      traditionalDate: new Date(year, 9, 31),
    },
    {
      name: "Winter Solstice",
      celticName: "Yule",
      meaning: "The Sun reborn, the longest night",
      rayName: "Magenta",
      rayColor: "#d946ef",
      date: dec_solstice.date,
    },
  ];

  const nowMs = date.getTime();
  const result = gates.map((g) => {
    const daysUntil = Math.round((g.date.getTime() - nowMs) / (1000 * 60 * 60 * 24));
    const traditionalDaysUntil = g.traditionalDate
      ? Math.ceil((g.traditionalDate.getTime() - nowMs) / (1000 * 60 * 60 * 24))
      : undefined;
    return { ...g, daysUntil, traditionalDaysUntil };
  });

  if (hemisphere === "southern") {
    return result.map((g) => {
      const southernMap: Record<string, string> = {
        Imbolc: "Lughnasadh",
        "Vernal Equinox": "Autumnal Equinox",
        Beltane: "Samhain",
        "Summer Solstice": "Winter Solstice",
        Lughnasadh: "Imbolc",
        "Autumnal Equinox": "Vernal Equinox",
        Samhain: "Beltane",
        "Winter Solstice": "Summer Solstice",
      };
      const flippedName = southernMap[g.name] ?? g.name;
      const matched = result.find((x) => x.name === flippedName);
      return matched ? { ...matched, name: g.name, celticName: g.celticName, meaning: g.meaning } : g;
    });
  }

  return result;
}

/* ── Main entry point ── */
export function getLunaSolSeasonInfo(date: Date, hemisphere: Hemisphere): LunaSolSeasonInfo {
  const lunaSolYear = getLunaSolYear(date);
  const colignyMonth = getCurrentColignyMonth(date);
  const allGates = computeWheelGates(date, hemisphere);

  // Current gate: the most recent gate whose date has passed.
  // We are "in" a season from the moment its gate opens until the next gate opens.
  const nowMs = date.getTime();
  let current: WheelGate | null = null;
  for (let i = allGates.length - 1; i >= 0; i--) {
    if (allGates[i].date.getTime() <= nowMs) {
      current = allGates[i];
      break;
    }
  }
  // If none have passed yet this year, current is last year's Winter Solstice
  if (!current) {
    const prevGates = computeWheelGates(new Date(date.getUTCFullYear() - 1, 0, 1), hemisphere);
    current = prevGates[prevGates.length - 1]; // Winter Solstice of previous year
  }

  // Update daysUntil for the current gate (will be <= 0 because it's in the past)
  current = { ...current, daysUntil: Math.round((current.date.getTime() - nowMs) / (1000 * 60 * 60 * 24)) };

  // Next gate: first upcoming gate from current year, or first gate of next year
  const future = allGates.filter((g) => g.date.getTime() > nowMs)
    .sort((a, b) => a.daysUntil - b.daysUntil);
  let next: WheelGate;
  if (future.length > 0) {
    next = future[0];
  } else {
    // All current-year gates have passed. Use first gate of next year.
    const nextYearGates = computeWheelGates(new Date(date.getUTCFullYear() + 1, 0, 1), hemisphere);
    next = nextYearGates[0];
  }

  const synodicMonthsSinceAnchor = getSynodicMonthsSinceAnchor(date);
  const yearsSinceAnchor = lunaSolYear;
  const drift = yearsSinceAnchor * DRIFT_PER_YEAR;
  const nextNewMoon = getNextNewMoon(date);

  return {
    lunaSolYear,
    currentMonth: colignyMonth,
    currentGate: current,
    nextGate: next,
    allGates,
    hemisphere,
    ciallosActive: colignyMonth.name === "Ciallos",
    ciallosYearInCycle: getMetonicYear(lunaSolYear + LS_EPOCH_YEAR_CE),
    daysDrifted: drift,
    synodicMonthsSinceAnchor,
    nextNewMoon: nextNewMoon ?? date,
  };
}
