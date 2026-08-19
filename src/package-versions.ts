import { readFile } from "node:fs/promises";

type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export async function benchmarkPackageVersions(): Promise<
  Record<string, string>
> {
  const contents = await readFile(
    new URL("../package.json", import.meta.url),
    "utf8",
  );
  const parsed = JSON.parse(contents) as PackageJson;
  const names = ["@ai-sdk/google", "@cloudflare/codemode", "ai", "wrangler"];
  return Object.fromEntries(
    names.map((name) => [
      name,
      parsed.dependencies?.[name] ??
        parsed.devDependencies?.[name] ??
        "unknown",
    ]),
  );
}
