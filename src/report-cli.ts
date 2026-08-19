import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { renderReport } from "./report";
import { benchmarkArtifactSchema } from "./types";

function inputPath(args: string[]): string {
  const inputIndex = args.indexOf("--input");
  const value = inputIndex >= 0 ? args[inputIndex + 1] : args[0];
  if (!value) {
    throw new Error("Usage: pnpm report --input <results.json>");
  }
  return resolve(value);
}

const path = inputPath(process.argv.slice(2));
const artifact = benchmarkArtifactSchema.parse(
  JSON.parse(await readFile(path, "utf8")) as unknown,
);
const output = resolve(path, "..", "report.html");
await writeFile(output, renderReport(artifact));
console.log(`Wrote ${output}`);
