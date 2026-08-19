# Code Mode Benchmark

An objective benchmark comparing conventional LLM tool calling with Code Mode.
Both strategies receive the same task, tools, synthetic business data, and
deterministic assertions. The benchmark records reliability, model turns, tool
calls, tokens, latency, generated programs, and exact side effects.

Code Mode lets a model write a short program that composes tools with ordinary
control flow. This repository tests when that execution strategy helps, when it
does not, and what it costs. It is deliberately not designed to make Code Mode
win every category.

## Current scope

Version 0 contains 24 scenarios, four in each category:

- Single lookups, included as controls where direct calling should be strong.
- Parallel fan-out across independent inventory lookups.
- Pagination and filtering over complete datasets.
- Joins across order, customer, and shipment services.
- Conditional branches based on retrieved data.
- Approved mutations with deterministic side-effect assertions.

The first real-model adapter uses Gemini through the Vercel AI SDK. The direct
strategy exposes the business tools normally. The Code Mode strategy exposes a
single `codemode` tool backed by `@cloudflare/codemode` and a network-disabled
Dynamic Worker sandbox.

## Setup

Requirements:

- Node.js 22 or newer
- pnpm 11
- A Gemini API key for real-model runs

```sh
pnpm install
cp .dev.vars.example .dev.vars
# Add GEMINI_API_KEY to .dev.vars
```

Run the type and unit suite:

```sh
pnpm test
```

Generate a clearly labelled scripted demonstration without making model calls:

```sh
pnpm run bench:scripted
```

Run the real benchmark with three repetitions per scenario and strategy:

```sh
pnpm run bench -- --model gemini-3.6-flash --repetitions 3
```

Run one scenario as a low-cost real-model smoke test:

```sh
pnpm run bench -- --scenario single-lookup-1 --repetitions 1
```

Run the locked ten-repetition publication configuration:

```sh
pnpm run bench:publish
```

Each run writes `results.json` and a self-contained `report.html` below a
timestamped directory in `artifacts/`. Regenerate a report from a stored JSON
artifact with:

```sh
pnpm run report -- --input artifacts/<run>/results.json
```

## Fairness rules

- The strategies share prompts, task data, tool descriptions, schemas, and
  model settings.
- Assertions compare exact structured output and applied side effects. An LLM
  judge is not part of the primary score.
- Model failures are samples, not candidates for hidden retries. The runner
  configures zero model retries.
- Results are grouped by task complexity so wins on orchestration-heavy tasks
  cannot hide regressions on simple tasks.
- Reports include 95% Wilson intervals and expose raw tool traces and generated
  Code Mode programs.
- Scripted artifacts always display a warning and must never be presented as
  model benchmark results.

## Architecture

The Node coordinator starts an isolated local Wrangler process on an ephemeral
port, submits one run at a time, aggregates the returned samples, writes the
artifacts, and terminates only the process it created. Generated code runs in a
Cloudflare Worker Loader sandbox with outbound networking disabled; business
capabilities are available only through the registered tools.

Scenario and artifact formats are validated with Zod. The strategy boundary is
provider-neutral so additional model adapters can be added without changing
scenario definitions or scoring.

## Interpretation

The benchmark answers a narrow question: given an identical capability set,
does moving orchestration into model-written code improve task completion or
efficiency? It does not measure factual knowledge, conversational quality, or
arbitrary coding ability.

Gemini-only results do not establish cross-model generality. Anthropic and
OpenAI adapters should use the same scenarios and scoring contract before any
general claim is made.
