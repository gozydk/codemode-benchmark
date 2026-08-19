import { DynamicWorkerExecutor } from "@cloudflare/codemode";
import { createCodeTool } from "@cloudflare/codemode/ai";
import { findScenario } from "./scenarios";
import { runModelSample } from "./model-runner";
import { strategySchema } from "./types";
import { z } from "zod";

type Bindings = {
  GEMINI_API_KEY: string;
  LOADER: WorkerLoader;
};

const runRequestSchema = z.object({
  scenarioId: z.string(),
  strategy: strategySchema,
  model: z.string().min(1),
  repetition: z.number().int().positive(),
});

function jsonResponse(value: unknown, status = 200): Response {
  return Response.json(value, { status });
}

export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({ ok: true });
    }
    if (request.method !== "POST" || url.pathname !== "/run") {
      return jsonResponse({ error: "Not found" }, 404);
    }
    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: "GEMINI_API_KEY is not configured" }, 503);
    }

    const parsed = runRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonResponse(
        { error: "Invalid run request", issues: parsed.error.issues },
        400,
      );
    }
    const scenario = findScenario(parsed.data.scenarioId);
    if (!scenario) {
      return jsonResponse({ error: "Unknown scenario" }, 404);
    }

    const sample = await runModelSample({
      apiKey: env.GEMINI_API_KEY,
      codeToolFactory: (tools) =>
        createCodeTool({
          tools,
          executor: new DynamicWorkerExecutor({
            loader: env.LOADER,
            globalOutbound: null,
          }),
        }),
      model: parsed.data.model,
      repetition: parsed.data.repetition,
      scenario,
      strategy: parsed.data.strategy,
    });
    return jsonResponse(sample);
  },
} satisfies ExportedHandler<Bindings>;
