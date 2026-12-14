import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonthsClamped,
  compareDates,
  dayOfWeek,
  daysInMonth,
  eachDay,
  firstOnOrAfter,
  formatHumanDate,
  makeDate,
} from "@/lib/dates";

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });
});

describe("dayOfWeek", () => {
  it("uses UTC with Sunday = 0", () => {
    expect(dayOfWeek("2026-12-13")).toBe(0);
    expect(dayOfWeek("2026-12-14")).toBe(1);
    expect(dayOfWeek("2026-12-19")).toBe(6);
  });
});

describe("addMonthsClamped", () => {
  it("keeps the anchor day and clamps short months", () => {
    expect(addMonthsClamped("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsClamped("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonthsClamped("2026-01-31", 2)).toBe("2026-03-31");
    expect(addMonthsClamped("2026-11-30", 3)).toBe("2027-02-28");
  });

  it("does not drift after a short month", () => {
    expect(addMonthsClamped(addMonthsClamped("2026-01-31", 1), 1)).toBe(
      "2026-03-28",
    );
    // The snapshot above is the drift we avoid by always stepping from the anchor.
    expect(addMonthsClamped("2026-01-31", 2)).toBe("2026-03-31");
  });
});

describe("firstOnOrAfter", () => {
  it("moves to the next month when the day has passed", () => {
    expect(firstOnOrAfter("2026-06-17", 5)).toBe("2026-07-05");
    expect(firstOnOrAfter("2026-06-03", 5)).toBe("2026-06-05");
    expect(firstOnOrAfter("2026-12-20", 5)).toBe("2027-01-05");
  });

  it("clamps to the month length", () => {
    expect(firstOnOrAfter("2026-02-01", 30)).toBe("2026-02-28");
    expect(firstOnOrAfter("2028-02-01", 30)).toBe("2028-02-29");
  });
});

describe("makeDate and daysInMonth", () => {
  it("handles leap years", () => {
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(makeDate(2026, 2, 31)).toBe("2026-02-28");
  });
});

describe("ranges", () => {
  it("enumerates days inclusively", () => {
    expect(eachDay("2026-12-13", "2026-12-15")).toEqual([
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
    ]);
  });

  it("formats dates without Intl", () => {
    expect(formatHumanDate("2026-12-21")).toBe("21 Dec 2026");
  });

  it("compares ISO dates lexicographically", () => {
    expect(compareDates("2026-12-13", "2026-12-14")).toBe(-1);
    expect(compareDates("2026-12-13", "2026-12-13")).toBe(0);
    expect(compareDates("2026-12-14", "2026-12-13")).toBe(1);
  });
});
