import { describe, expect, it } from "vitest";
import { aggregateArtifact, wilsonInterval } from "./aggregate";
import { scenarios } from "./scenarios";
import { runScriptedSample } from "./scripted";

describe("benchmark aggregation", () => {
  it("computes bounded Wilson confidence intervals", () => {
    expect(wilsonInterval(0, 10)[0]).toBe(0);
    expect(wilsonInterval(10, 10)[1]).toBe(1);
    const [low, high] = wilsonInterval(5, 10);
    expect(low).toBeGreaterThan(0);
    expect(high).toBeLessThan(1);
    expect(low).toBeLessThan(0.5);
    expect(high).toBeGreaterThan(0.5);
  });

  it("aggregates overall and per-category rows", () => {
    const sampleScenario = scenarios[0];
    expect(sampleScenario).toBeDefined();
    if (!sampleScenario) return;
    const samples = (["direct", "codemode"] as const).map((strategy) =>
      runScriptedSample({
        scenario: sampleScenario,
        strategy,
        repetition: 1,
      }),
    );
    const rows = aggregateArtifact({
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      kind: "scripted",
      model: "scripted-fixture",
      repetitions: 1,
      packageVersions: {},
      samples,
    });
    expect(rows).toHaveLength(4);
    expect(rows.filter((row) => row.category === "all")).toHaveLength(2);
  });
});
