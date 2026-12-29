import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
const p = (x: string) => fileURLToPath(new URL(x, import.meta.url));
export default defineConfig({ test: { include: ["tests/*.test.ts"], environment: "node" }, resolve: { alias: { "@": p("./src"), "server-only": p("./tests/empty.ts") } } });
