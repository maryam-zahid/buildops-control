// Resolves "@/..." imports to src/*.ts for node:test (no extra packages).
import { existsSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const base = path.join(root, specifier.slice(2));
    const candidates = [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")];
    const found = candidates.find((candidate) => existsSync(candidate));

    if (found) {
      return nextResolve(pathToFileURL(found).href, context);
    }
  }

  return nextResolve(specifier, context);
}
