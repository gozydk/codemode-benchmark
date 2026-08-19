import { scoreScenario } from "./scoring";
import type { BenchmarkSample, Scenario, Strategy } from "./types";

function scriptedTrace(scenario: Scenario) {
  return scenario.expectedEffects.map((effect) => ({
    tool: effect.tool,
    args: effect.args,
    result: scenario.expectedOutput,
    effect: true,
  }));
}

export function runScriptedSample(input: {
  scenario: Scenario;
  strategy: Strategy;
  repetition: number;
}): BenchmarkSample {
  const trace = scriptedTrace(input.scenario);
  const score = scoreScenario(
    input.scenario,
    input.scenario.expectedOutput,
    trace,
  );
  const complexity = [
    "single_lookup",
    "parallel_fanout",
    "paginated_filter",
    "cross_service_join",
    "conditional_branch",
    "approved_mutation",
  ].indexOf(input.scenario.category);
  const direct = input.strategy === "direct";
  const modelTurns = direct ? Math.max(2, complexity + 2) : 2;
  const toolCalls =
    input.scenario.category === "parallel_fanout"
      ? 3
      : input.scenario.category === "paginated_filter"
        ? 4
        : input.scenario.category === "cross_service_join"
          ? 3
          : 1;
  return {
    scenarioId: input.scenario.id,
    category: input.scenario.category,
    strategy: input.strategy,
    model: "scripted-fixture",
    repetition: input.repetition,
    startedAt: new Date().toISOString(),
    durationMs: direct ? modelTurns * 120 : 180 + toolCalls * 15,
    passed: score.passed,
    output: input.scenario.expectedOutput,
    rawText: JSON.stringify(input.scenario.expectedOutput),
    error: null,
    failureKind: score.failureKind,
    modelTurns,
    toolCalls,
    invalidToolCalls: 0,
    code: direct
      ? null
      : "async () => { /* deterministic scripted demonstration */ }",
    usage: {
      inputTokens: direct ? modelTurns * 320 : 640,
      outputTokens: direct ? modelTurns * 60 : 140,
      totalTokens: direct ? modelTurns * 380 : 780,
    },
    trace,
  };
}
