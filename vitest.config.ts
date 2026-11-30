import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Unit and integration tests (Vitest). Browser end-to-end tests live in e2e/
// and run with Playwright (`pnpm test:e2e`).
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 20_000, // PGlite boots a WebAssembly Postgres on first use
    // drizzle-orm ships CJS and ESM side by side; transforming it in Vitest
    // avoids Node 22+'s "require(esm) in a cycle" error.
    server: { deps: { inline: [/drizzle-orm/] } },
  },
});
