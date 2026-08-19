import { createGoogleGenerativeAI } from "@ai-sdk/google";
import {
  generateText,
  stepCountIs,
  type LanguageModel,
  type Tool,
  type ToolSet,
} from "ai";
import { createBusinessToolRuntime } from "./business-tools";
import { parseJsonOutput, scoreScenario } from "./scoring";
import type { BenchmarkSample, Scenario, Strategy, Usage } from "./types";

const systemInstruction = [
  "You are running a tool-use benchmark.",
  "Use the available tools for every business fact; do not guess fixture data.",
  "Complete the requested task and finish with only the exact JSON object requested by the user.",
  "Do not wrap the final JSON in Markdown and do not add commentary.",
].join(" ");

type ModelRunnerInput = {
  apiKey?: string;
  languageModel?: LanguageModel;
  codeToolFactory?: (tools: ToolSet) => Tool;
  model: string;
  repetition: number;
  scenario: Scenario;
  strategy: Strategy;
};

function nullableTokenCount(value: number | undefined): number | null {
  return value ?? null;
}

function usageFromResult(result: {
  totalUsage: {
    inputTokens: number | undefined;
    outputTokens: number | undefined;
    totalTokens: number | undefined;
  };
}): Usage {
  return {
    inputTokens: nullableTokenCount(result.totalUsage.inputTokens),
    outputTokens: nullableTokenCount(result.totalUsage.outputTokens),
    totalTokens: nullableTokenCount(result.totalUsage.totalTokens),
  };
}

function generatedCodeFromCalls(calls: unknown[]): string | null {
  for (const call of calls) {
    if (!call || typeof call !== "object") continue;
    const candidate = call as {
      toolName?: unknown;
      input?: unknown;
    };
    if (candidate.toolName !== "codemode") continue;
    if (
      candidate.input &&
      typeof candidate.input === "object" &&
      "code" in candidate.input &&
      typeof (candidate.input as { code?: unknown }).code === "string"
    ) {
      return (candidate.input as { code: string }).code;
    }
  }
  return null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runModelSample(
  input: ModelRunnerInput,
): Promise<BenchmarkSample> {
  const startedAt = new Date();
  const started = performance.now();
  const runtime = createBusinessToolRuntime();
  let modelTurns = 0;
  let generatedCode: string | null = null;
  const languageModel =
    input.languageModel ??
    createGoogleGenerativeAI({
      apiKey: input.apiKey ?? "",
    })(input.model);

  try {
    if (input.strategy === "codemode" && !input.codeToolFactory) {
      throw new Error("Code Mode requires a code tool factory");
    }
    const tools =
      input.strategy === "direct"
        ? runtime.tools
        : {
            codemode: input.codeToolFactory?.(runtime.tools) as Tool,
          };

    const result = await generateText({
      model: languageModel,
      system: systemInstruction,
      prompt: input.scenario.prompt,
      tools,
      stopWhen: stepCountIs(input.strategy === "direct" ? 20 : 5),
      maxRetries: 0,
      temperature: 0,
      onStepFinish: (step) => {
        modelTurns += 1;
        generatedCode = generatedCodeFromCalls(step.toolCalls) ?? generatedCode;
      },
    });

    let output: unknown;
    try {
      output = parseJsonOutput(result.text);
    } catch (error) {
      return {
        scenarioId: input.scenario.id,
        category: input.scenario.category,
        strategy: input.strategy,
        model: input.model,
        repetition: input.repetition,
        startedAt: startedAt.toISOString(),
        durationMs: performance.now() - started,
        passed: false,
        rawText: result.text,
        error: errorMessage(error),
        failureKind: "invalid_json",
        modelTurns,
        toolCalls: runtime.trace.length,
        invalidToolCalls: 0,
        code: generatedCode,
        usage: usageFromResult(result),
        trace: runtime.trace,
      };
    }

    const score = scoreScenario(input.scenario, output, runtime.trace);
    return {
      scenarioId: input.scenario.id,
      category: input.scenario.category,
      strategy: input.strategy,
      model: input.model,
      repetition: input.repetition,
      startedAt: startedAt.toISOString(),
      durationMs: performance.now() - started,
      passed: score.passed,
      output,
      rawText: result.text,
      error: null,
      failureKind: score.failureKind,
      modelTurns,
      toolCalls: runtime.trace.length,
      invalidToolCalls: 0,
      code: generatedCode,
      usage: usageFromResult(result),
      trace: runtime.trace,
    };
  } catch (error) {
    const message = errorMessage(error);
    const sandboxFailure =
      input.strategy === "codemode" &&
      /sandbox|worker|code|execution|loader/i.test(message);
    return {
      scenarioId: input.scenario.id,
      category: input.scenario.category,
      strategy: input.strategy,
      model: input.model,
      repetition: input.repetition,
      startedAt: startedAt.toISOString(),
      durationMs: performance.now() - started,
      passed: false,
      rawText: "",
      error: message,
      failureKind: sandboxFailure ? "sandbox_error" : "model_error",
      modelTurns,
      toolCalls: runtime.trace.length,
      invalidToolCalls: 0,
      code: generatedCode,
      usage: { inputTokens: null, outputTokens: null, totalTokens: null },
      trace: runtime.trace,
    };
  }
}
