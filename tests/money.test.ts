import { describe, expect, it } from "vitest";

import { formatDzd, formatDzdCompact, roundDzd } from "@/lib/money";

describe("formatDzd", () => {
  it("groups thousands with spaces", () => {
    expect(formatDzd(240_000)).toBe("240 000 DZD");
    expect(formatDzd(1_234_567)).toBe("1 234 567 DZD");
  });

  it("handles zero and negatives", () => {
    expect(formatDzd(0)).toBe("0 DZD");
    expect(formatDzd(-7_600)).toBe("-7 600 DZD");
  });

  it("rounds to whole dinars at the display boundary only", () => {
    expect(formatDzd(1_234.56)).toBe("1 235 DZD");
    expect(roundDzd(2.5)).toBe(3);
  });
});

describe("formatDzdCompact", () => {
  it("compacts thousands and millions", () => {
    expect(formatDzdCompact(240_000)).toBe("240k DZD");
    expect(formatDzdCompact(12_500)).toBe("12.5k DZD");
    expect(formatDzdCompact(2_400_000)).toBe("2.4 M DZD");
    expect(formatDzdCompact(9_000)).toBe("9 000 DZD");
  });

  it("keeps the sign", () => {
    expect(formatDzdCompact(-125_000)).toBe("-125k DZD");
  });
});
