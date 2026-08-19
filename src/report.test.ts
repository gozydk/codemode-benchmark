import { describe, expect, it } from "vitest";
import { renderReport } from "./report";
import { scenarios } from "./scenarios";
import { runScriptedSample } from "./scripted";

describe("HTML report", () => {
  it("labels scripted output and includes both strategies", () => {
    const scenario = scenarios[0];
    expect(scenario).toBeDefined();
    if (!scenario) return;
    const html = renderReport({
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      kind: "scripted",
      model: "scripted-fixture",
      repetitions: 1,
      packageVersions: {},
      samples: (["direct", "codemode"] as const).map((strategy) =>
        runScriptedSample({ scenario, strategy, repetition: 1 }),
      ),
    });
    expect(html).toContain("Scripted demonstration");
    expect(html).toContain("Direct pass rate");
    expect(html).toContain("Code Mode pass rate");
  });
});
