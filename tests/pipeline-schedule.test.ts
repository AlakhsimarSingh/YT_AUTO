import { describe, expect, it } from "vitest";
import { nextSlots } from "../pipeline/schedule";

// The posting schedule is fixed: Tuesday, Thursday and Sunday at 2 pm New
// York time, whatever the season (daylight saving moves the UTC hour).
const ny = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(d);

describe("the posting schedule", () => {
  it("is three posts a week, Tue/Thu/Sun at 2 pm New York time", () => {
    const slots = nextSlots(6, Date.UTC(2026, 10, 17, 5, 0)); // Tue 17 Nov, 00:00 New York
    expect(slots.map(ny)).toEqual(["Tue 2:00 PM", "Thu 2:00 PM", "Sun 2:00 PM", "Tue 2:00 PM", "Thu 2:00 PM", "Sun 2:00 PM"]);
  });

  it("keeps 2 pm local across the daylight-saving change", () => {
    // US clocks go back on 1 Nov 2026: 2 pm is 18:00 UTC before, 19:00 after.
    const slots = nextSlots(4, Date.UTC(2026, 9, 26, 12, 0));
    expect(slots.map(ny)).toEqual(["Tue 2:00 PM", "Thu 2:00 PM", "Sun 2:00 PM", "Tue 2:00 PM"]);
    expect(slots.map((d) => d.getUTCHours())).toEqual([18, 18, 19, 19]);
  });

  it("never offers a slot that has already passed", () => {
    const now = Date.UTC(2026, 10, 17, 19, 30); // Tue 2:30 pm New York
    expect(nextSlots(1, now)[0].getTime()).toBeGreaterThan(now);
  });
});
