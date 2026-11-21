// The fixed posting schedule: 3 a week, Tuesday, Thursday and Sunday at
// 2 pm New York time (lunch on the US east coast, evening in the UK).
// The Strategist (Phase 5) may move a post's time within its day; never the days.

export const TIMEZONE = "America/New_York";
export const SLOTS = [
  { weekday: 2, hour: 14, minute: 0 }, // Tuesday
  { weekday: 4, hour: 14, minute: 0 }, // Thursday
  { weekday: 0, hour: 14, minute: 0 }, // Sunday
];
export const POSTS_PER_WEEK = SLOTS.length;

// A wall-clock time in a time zone, as a UTC instant (handles daylight saving).
const zoned = (tz: string, y: number, mo: number, d: number, h: number, mi: number) => {
  const guess = Date.UTC(y, mo, d, h, mi);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return guess - (asUtc - guess);
};

// The next `count` posting times after `from`.
export const nextSlots = (count: number, from = Date.now()): Date[] => {
  const out: Date[] = [];
  const day = new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
  for (let i = 0; out.length < count && i < 60; i++) {
    const p = Object.fromEntries(day.formatToParts(new Date(from + i * 86_400_000)).map((x) => [x.type, x.value]));
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
    for (const s of SLOTS.filter((x) => x.weekday === weekday)) {
      const t = zoned(TIMEZONE, Number(p.year), Number(p.month) - 1, Number(p.day), s.hour, s.minute);
      if (t > from && !out.some((d) => d.getTime() === t)) out.push(new Date(t));
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime()).slice(0, count);
};
