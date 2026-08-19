import { describe, expect, it } from "vitest";
import { scenarios } from "./scenarios";
import { categorySchema, scenarioSchema } from "./types";

describe("benchmark scenarios", () => {
  it("contains four valid scenarios for each category", () => {
    expect(scenarios).toHaveLength(24);
    for (const category of categorySchema.options) {
      expect(
        scenarios.filter((scenario) => scenario.category === category),
      ).toHaveLength(4);
    }
    expect(() =>
      scenarios.map((scenario) => scenarioSchema.parse(scenario)),
    ).not.toThrow();
  });

  it("uses unique stable identifiers", () => {
    expect(new Set(scenarios.map((scenario) => scenario.id)).size).toBe(
      scenarios.length,
    );
  });
});
