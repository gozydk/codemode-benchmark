import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { benchmarkPackageVersions } from "./package-versions";
import { renderReport } from "./report";
import { scenarios } from "./scenarios";
import { runScriptedSample } from "./scripted";
import {
  benchmarkArtifactSchema,
  benchmarkSampleSchema,
  type BenchmarkArtifact,
  type BenchmarkSample,
  type Strategy,
} from "./types";

type CliOptions = {
  scripted: boolean;
  repetitions: number;
  model: string;
  scenarioId: string | null;
};

function parsePositiveInteger(value: string | undefined, flag: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${flag} requires a positive integer`);
  }
  return parsed;
}

function parseArgs(args: string[]): CliOptions {
  let scripted = false;
  let repetitions = 3;
  let model = "gemini-3.6-flash";
  let scenarioId: string | null = null;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--") continue;
    if (arg === "--scripted") scripted = true;
    else if (arg === "--repetitions") {
      repetitions = parsePositiveInteger(args[index + 1], arg);
      index += 1;
    } else if (arg === "--model") {
      const value = args[index + 1];
      if (!value) throw new Error("--model requires a model ID");
      model = value;
      index += 1;
    } else if (arg === "--scenario") {
      const value = args[index + 1];
      if (!value) throw new Error("--scenario requires a scenario ID");
      scenarioId = value;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { scripted, repetitions, model, scenarioId };
}

function selectedScenarios(options: CliOptions) {
  if (!options.scenarioId) return scenarios;
  const selected = scenarios.filter(
    (scenario) => scenario.id === options.scenarioId,
  );
  if (selected.length === 0) {
    throw new Error(`Unknown scenario: ${options.scenarioId}`);
  }
  return selected;
}

async function waitForWorker(
  baseUrl: string,
  child: ChildProcess,
): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Wrangler exited with code ${child.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) return;
    } catch {
      // The local Worker is still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  throw new Error("Timed out waiting for the local benchmark Worker");
}

async function runRealSamples(options: CliOptions): Promise<BenchmarkSample[]> {
  const port = 9_300 + Math.floor(Math.random() * 300);
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(
    "pnpm",
    ["exec", "wrangler", "dev", "--port", String(port), "--log-level", "error"],
    { cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"] },
  );
  let logs = "";
  child.stdout?.on("data", (chunk: Buffer) => {
    logs += chunk.toString();
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    logs += chunk.toString();
  });

  try {
    await waitForWorker(baseUrl, child);
    const samples: BenchmarkSample[] = [];
    const strategies: Strategy[] = ["direct", "codemode"];
    const scenariosToRun = selectedScenarios(options);
    const total =
      scenariosToRun.length * strategies.length * options.repetitions;
    for (
      let repetition = 1;
      repetition <= options.repetitions;
      repetition += 1
    ) {
      for (const scenario of scenariosToRun) {
        for (const strategy of strategies) {
          const response = await fetch(`${baseUrl}/run`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              scenarioId: scenario.id,
              strategy,
              model: options.model,
              repetition,
            }),
          });
          if (!response.ok) {
            throw new Error(
              `Worker returned ${response.status}: ${await response.text()}`,
            );
          }
          samples.push(benchmarkSampleSchema.parse(await response.json()));
          process.stdout.write(`\rCompleted ${samples.length}/${total}`);
        }
      }
    }
    process.stdout.write("\n");
    return samples;
  } catch (error) {
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${logs.trim()}`,
    );
  } finally {
    child.kill("SIGTERM");
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const strategies: Strategy[] = ["direct", "codemode"];
  const scenariosToRun = selectedScenarios(options);
  const samples = options.scripted
    ? Array.from({ length: options.repetitions }, (_, repetitionIndex) =>
        scenariosToRun.flatMap((scenario) =>
          strategies.map((strategy) =>
            runScriptedSample({
              scenario,
              strategy,
              repetition: repetitionIndex + 1,
            }),
          ),
        ),
      ).flat()
    : await runRealSamples(options);

  const artifact: BenchmarkArtifact = benchmarkArtifactSchema.parse({
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    kind: options.scripted ? "scripted" : "model",
    model: options.scripted ? "scripted-fixture" : options.model,
    repetitions: options.repetitions,
    packageVersions: await benchmarkPackageVersions(),
    samples,
  });
  const stamp = artifact.generatedAt.replaceAll(":", "-");
  const outputDirectory = resolve("artifacts", stamp);
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(
    resolve(outputDirectory, "results.json"),
    `${JSON.stringify(artifact, null, 2)}\n`,
  );
  await writeFile(
    resolve(outputDirectory, "report.html"),
    renderReport(artifact),
  );
  console.log(`Wrote ${outputDirectory}/results.json`);
  console.log(`Wrote ${outputDirectory}/report.html`);
}

await main();
