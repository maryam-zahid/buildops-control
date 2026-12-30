// Module hooks for the integration test only: real services and a real
// PostgreSQL database, with the Clerk login replaced by a test user.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..", "src");
const local = (file) => pathToFileURL(path.join(here, file)).href;

export async function resolve(specifier, context, next) {
  if (specifier === "server-only") return next(local("empty.mjs"), context);
  if (specifier === "next/navigation") return next(local("next-navigation.mjs"), context);
  if (specifier === "@/lib/auth") return next(local("fake-auth.ts"), context);

  if (specifier.startsWith("@/")) {
    const base = path.join(root, specifier.slice(2));
    for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (existsSync(candidate)) return next(pathToFileURL(candidate).href, context);
    }
  }

  // Generated Prisma client uses extensionless relative imports.
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith(pathToFileURL(root).href)) {
    const base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    for (const candidate of [`${base}.ts`, base.replace(/\.js$/, ".ts")]) {
      if (existsSync(candidate)) return next(pathToFileURL(candidate).href, context);
    }
  }

  return next(specifier, context);
}
