import { register } from "node:module";

// Safety: this test empties the users and projects tables.
const url = process.env.DATABASE_URL ?? "";
const name = url.split("/").pop()?.split("?")[0] ?? "";
if (!name.endsWith("_test")) {
  console.error(`Refusing to run: DATABASE_URL must point to a database whose name ends with "_test" (got "${name}").`);
  process.exit(1);
}

register("./hooks.mjs", import.meta.url);
