import type {
  BenchmarkArtifact,
  BenchmarkSample,
  ScenarioCategory,
  Strategy,
} from "./types";

export type AggregateRow = {
  strategy: Strategy;
  category: ScenarioCategory | "all";
  samples: number;
  passed: number;
  passRate: number;
  confidenceLow: number;
  confidenceHigh: number;
  meanTurns: number;
  meanToolCalls: number;
  meanTokens: number | null;
  meanDurationMs: number;
};

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function wilsonInterval(
  passed: number,
  total: number,
  z = 1.96,
): [number, number] {
  if (total === 0) return [0, 0];
  const proportion = passed / total;
  const denominator = 1 + (z * z) / total;
  const center = proportion + (z * z) / (2 * total);
  const margin =
    z *
    Math.sqrt(
      (proportion * (1 - proportion)) / total + (z * z) / (4 * total * total),
    );
  return [
    Math.max(0, (center - margin) / denominator),
    Math.min(1, (center + margin) / denominator),
  ];
}

function aggregateSamples(
  strategy: Strategy,
  category: ScenarioCategory | "all",
  samples: BenchmarkSample[],
): AggregateRow {
  const passed = samples.filter((sample) => sample.passed).length;
  const [confidenceLow, confidenceHigh] = wilsonInterval(
    passed,
    samples.length,
  );
  const tokenValues = samples.flatMap((sample) =>
    sample.usage.totalTokens === null ? [] : [sample.usage.totalTokens],
  );
  return {
    strategy,
    category,
    samples: samples.length,
    passed,
    passRate: samples.length === 0 ? 0 : passed / samples.length,
    confidenceLow,
    confidenceHigh,
    meanTurns: mean(samples.map((sample) => sample.modelTurns)),
    meanToolCalls: mean(samples.map((sample) => sample.toolCalls)),
    meanTokens: tokenValues.length === 0 ? null : mean(tokenValues),
    meanDurationMs: mean(samples.map((sample) => sample.durationMs)),
  };
}

export function aggregateArtifact(artifact: BenchmarkArtifact): AggregateRow[] {
  const strategies: Strategy[] = ["direct", "codemode"];
  const categories = [
    ...new Set(artifact.samples.map((sample) => sample.category)),
  ];
  return strategies.flatMap((strategy) => {
    const strategySamples = artifact.samples.filter(
      (sample) => sample.strategy === strategy,
    );
    return [
      aggregateSamples(strategy, "all", strategySamples),
      ...categories.map((category) =>
        aggregateSamples(
          strategy,
          category,
          strategySamples.filter((sample) => sample.category === category),
        ),
      ),
    ];
  });
}
