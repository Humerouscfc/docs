import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/shopflow_test',
      ALLOW_TEST_PAYMENTS: 'true',
      STRIPE_SECRET_KEY: '',
    },
    testTimeout: 20_000,
  },
});
