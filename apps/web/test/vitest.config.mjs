// The server tests of /api/roger (Anthropic and the database are mocked). Run from apps/web:
//   node ../../node_modules/.pnpm/vitest@*/node_modules/vitest/vitest.mjs run --config test/vitest.config.mjs
import { fileURLToPath } from "node:url";
const src = fileURLToPath(new URL("../src", import.meta.url));
export default { resolve: { alias: { "@": src } }, test: { include: ["test/**/*.test.ts"] } };
