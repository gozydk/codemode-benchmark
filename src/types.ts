import { z } from "zod";

export const strategySchema = z.enum(["direct", "codemode"]);
export type Strategy = z.infer<typeof strategySchema>;

export const categorySchema = z.enum([
  "single_lookup",
  "parallel_fanout",
  "paginated_filter",
  "cross_service_join",
  "conditional_branch",
  "approved_mutation",
]);
export type ScenarioCategory = z.infer<typeof categorySchema>;

export const expectedEffectSchema = z.object({
  tool: z.string(),
  args: z.record(z.string(), z.unknown()),
});
export type ExpectedEffect = z.infer<typeof expectedEffectSchema>;

export const scenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  category: categorySchema,
  prompt: z.string().min(1),
  expectedOutput: z.unknown(),
  expectedEffects: z.array(expectedEffectSchema).default([]),
});
export type Scenario = z.infer<typeof scenarioSchema>;

export const toolTraceEntrySchema = z.object({
  tool: z.string(),
  args: z.record(z.string(), z.unknown()),
  result: z.unknown(),
  effect: z.boolean(),
});
export type ToolTraceEntry = z.infer<typeof toolTraceEntrySchema>;

export const usageSchema = z.object({
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  totalTokens: z.number().int().nonnegative().nullable(),
});
export type Usage = z.infer<typeof usageSchema>;

export const benchmarkSampleSchema = z.object({
  scenarioId: z.string(),
  category: categorySchema,
  strategy: strategySchema,
  model: z.string(),
  repetition: z.number().int().positive(),
  startedAt: z.string().datetime(),
  durationMs: z.number().nonnegative(),
  passed: z.boolean(),
  output: z.unknown().optional(),
  rawText: z.string(),
  error: z.string().nullable(),
  failureKind: z
    .enum([
      "output_mismatch",
      "effect_mismatch",
      "invalid_json",
      "model_error",
      "tool_error",
      "sandbox_error",
    ])
    .nullable(),
  modelTurns: z.number().int().nonnegative(),
  toolCalls: z.number().int().nonnegative(),
  invalidToolCalls: z.number().int().nonnegative(),
  code: z.string().nullable(),
  usage: usageSchema,
  trace: z.array(toolTraceEntrySchema),
});
export type BenchmarkSample = z.infer<typeof benchmarkSampleSchema>;

export const benchmarkArtifactSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime(),
  kind: z.enum(["scripted", "model"]),
  model: z.string(),
  repetitions: z.number().int().positive(),
  packageVersions: z.record(z.string(), z.string()),
  samples: z.array(benchmarkSampleSchema),
});
export type BenchmarkArtifact = z.infer<typeof benchmarkArtifactSchema>;
