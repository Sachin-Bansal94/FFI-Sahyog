import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  resolve: { alias: { '@sahayog/shared': fileURLToPath(new URL('./shared/src/index.ts', import.meta.url)) } },
  test: {
    globalSetup: ['./tests/globalSetup.ts'],
    include: ['tests/**/*.test.ts', 'backend/src/**/*.test.ts'], testTimeout: 90_000, hookTimeout: 90_000, fileParallelism: false,
    env: { TABLE_NAME: 'SahayogTest', REGION: 'ap-southeast-2', AWS_REGION: 'ap-southeast-2', HMAC_KEY: 'test-hmac-key-not-a-secret', DEMO_MODE: 'true' },
  },
});
