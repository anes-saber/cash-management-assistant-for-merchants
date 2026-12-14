import { describe, expect, it } from "vitest";

import {
  createRng,
  hashSeed,
  mulberry32,
  standardNormal,
  weightedPick,
} from "@/lib/rng";

describe("mulberry32", () => {
  it("is identical for the same seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const left = Array.from({ length: 25 }, () => a());
    const right = Array.from({ length: 25 }, () => b());
    expect(left).toEqual(right);
  });

  it("gives different streams for different seeds", () => {
    expect(mulberry32(42)()).not.toBe(mulberry32(43)());
  });

  it("stays inside [0, 1)", () => {
    const rng = mulberry32(7);
    for (let index = 0; index < 10_000; index += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("has a sane mean", () => {
    const rng = mulberry32(1234);
    let total = 0;
    const draws = 50_000;
    for (let index = 0; index < draws; index += 1) total += rng();
    expect(total / draws).toBeCloseTo(0.5, 2);
  });
});

describe("hashSeed", () => {
  it("is deterministic and salt-sensitive", () => {
    expect(hashSeed(2026, "trading")).toBe(hashSeed(2026, "trading"));
    expect(hashSeed(2026, "trading")).not.toBe(hashSeed(2026, "events"));
    expect(hashSeed(2026, "trading")).not.toBe(hashSeed(2027, "trading"));
  });

  it("produces independent-looking streams per concern", () => {
    const trading = createRng(2026, "trading");
    const events = createRng(2026, "events");
    expect(trading()).not.toBe(events());
  });
});

describe("standardNormal", () => {
  it("is finite and identical for identical seeds", () => {
    const a = createRng(9, "normal");
    const b = createRng(9, "normal");
    for (let index = 0; index < 200; index += 1) {
      const value = standardNormal(a);
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBe(standardNormal(b));
    }
  });
});

describe("weightedPick", () => {
  it("returns a valid index", () => {
    const rng = createRng(5, "pick");
    for (let index = 0; index < 1_000; index += 1) {
      const picked = weightedPick(rng, [0, 2, 0, 1]);
      expect(picked).toBeGreaterThanOrEqual(0);
      expect(picked).toBeLessThan(4);
      expect([1, 3]).toContain(picked);
    }
  });
});
