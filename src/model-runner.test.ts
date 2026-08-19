import type { LanguageModelV3GenerateResult } from "@ai-sdk/provider";
import { tool, type ToolSet } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { z } from "zod";
import { describe, expect, it } from "vitest";
import { runModelSample } from "./model-runner";
import { findScenario } from "./scenarios";

const usage = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: 0,
    cacheWrite: 0,
  },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};

function toolCallResult(
  toolName: string,
  input: Record<string, unknown>,
): LanguageModelV3GenerateResult {
  return {
    content: [
      {
        type: "tool-call",
        toolCallId: "call_1",
        toolName,
        input: JSON.stringify(input),
      },
    ],
    finishReason: { unified: "tool-calls", raw: "tool-calls" },
    usage,
    warnings: [],
  };
}

function textResult(text: string): LanguageModelV3GenerateResult {
  return {
    content: [{ type: "text", text }],
    finishReason: { unified: "stop", raw: "stop" },
    usage,
    warnings: [],
  };
}

describe("model strategy runner", () => {
  it("executes a direct tool loop with a scripted model", async () => {
    const scenario = findScenario("single-lookup-1");
    expect(scenario).toBeDefined();
    if (!scenario) return;
    const responses = [
      toolCallResult("getCustomer", { customerId: "cus_ada" }),
      textResult(JSON.stringify(scenario.expectedOutput)),
    ];
    let responseIndex = 0;
    const model = new MockLanguageModelV3({
      doGenerate: async () => {
        const response = responses[responseIndex];
        responseIndex += 1;
        if (!response) throw new Error("Unexpected model call");
        return response;
      },
    });
    const sample = await runModelSample({
      languageModel: model,
      model: "mock-model",
      repetition: 1,
      scenario,
      strategy: "direct",
    });
    expect(sample.passed).toBe(true);
    expect(sample.modelTurns).toBe(2);
    expect(sample.trace.map((entry) => entry.tool)).toEqual(["getCustomer"]);
  });

  it("executes a Code Mode loop with a scripted model and executor", async () => {
    const scenario = findScenario("single-lookup-1");
    expect(scenario).toBeDefined();
    if (!scenario) return;
    const code = 'async () => codemode.getCustomer({ customerId: "cus_ada" })';
    const responses = [
      toolCallResult("codemode", { code }),
      textResult(JSON.stringify(scenario.expectedOutput)),
    ];
    let responseIndex = 0;
    const model = new MockLanguageModelV3({
      doGenerate: async () => {
        const response = responses[responseIndex];
        responseIndex += 1;
        if (!response) throw new Error("Unexpected model call");
        return response;
      },
    });
    const sample = await runModelSample({
      languageModel: model,
      codeToolFactory: (tools: ToolSet) =>
        tool({
          description: "Execute benchmark code.",
          inputSchema: z.object({ code: z.string() }),
          execute: async () => {
            const getCustomer = tools.getCustomer;
            if (!getCustomer || !("execute" in getCustomer)) {
              throw new Error("getCustomer is unavailable");
            }
            return getCustomer.execute?.(
              { customerId: "cus_ada" },
              {
                toolCallId: "inner_1",
                messages: [],
              },
            );
          },
        }),
      model: "mock-model",
      repetition: 1,
      scenario,
      strategy: "codemode",
    });
    expect(sample.passed).toBe(true);
    expect(sample.code).toBe(code);
    expect(sample.trace.map((entry) => entry.tool)).toEqual(["getCustomer"]);
  });
});
