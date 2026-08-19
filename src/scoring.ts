import { isDeepStrictEqual } from "node:util";
import type { ExpectedEffect, Scenario, ToolTraceEntry } from "./types";

export type ScoreResult = {
  passed: boolean;
  failureKind: "output_mismatch" | "effect_mismatch" | null;
};

export function parseJsonOutput(text: string): unknown {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(withoutFence) as unknown;
}

function appliedEffects(trace: ToolTraceEntry[]): ExpectedEffect[] {
  return trace
    .filter((entry) => entry.effect)
    .map((entry) => ({ tool: entry.tool, args: entry.args }));
}

export function scoreScenario(
  scenario: Scenario,
  output: unknown,
  trace: ToolTraceEntry[],
): ScoreResult {
  if (!isDeepStrictEqual(output, scenario.expectedOutput)) {
    return { passed: false, failureKind: "output_mismatch" };
  }
  if (!isDeepStrictEqual(appliedEffects(trace), scenario.expectedEffects)) {
    return { passed: false, failureKind: "effect_mismatch" };
  }
  return { passed: true, failureKind: null };
}
