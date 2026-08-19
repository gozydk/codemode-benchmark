import { describe, expect, it } from "vitest";
import { parseJsonOutput, scoreScenario } from "./scoring";
import { findScenario } from "./scenarios";

describe("scenario scoring", () => {
  it("accepts exact output and effects", () => {
    const scenario = findScenario("approved-mutation-1");
    expect(scenario).toBeDefined();
    if (!scenario) return;
    const effect = scenario.expectedEffects[0];
    expect(effect).toBeDefined();
    if (!effect) return;
    expect(
      scoreScenario(scenario, scenario.expectedOutput, [
        {
          tool: effect.tool,
          args: effect.args,
          result: scenario.expectedOutput,
          effect: true,
        },
      ]),
    ).toEqual({ passed: true, failureKind: null });
  });

  it("rejects extra side effects even when output is correct", () => {
    const scenario = findScenario("single-lookup-1");
    expect(scenario).toBeDefined();
    if (!scenario) return;
    expect(
      scoreScenario(scenario, scenario.expectedOutput, [
        {
          tool: "createFollowUp",
          args: { customerId: "cus_ada" },
          result: { created: true },
          effect: true,
        },
      ]),
    ).toEqual({ passed: false, failureKind: "effect_mismatch" });
  });

  it("parses plain and fenced JSON", () => {
    expect(parseJsonOutput('{"ok":true}')).toEqual({ ok: true });
    expect(parseJsonOutput('```json\n{"ok":true}\n```')).toEqual({ ok: true });
  });
});
