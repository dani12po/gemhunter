import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    // Windows CI: dynamic imports of Next route handlers under parallel
    // workers can exceed the 5s default and cause spurious timeouts.
    testTimeout: 30_000,
    include: [
      'src/lib/__tests__/**/*.test.ts',
      'src/components/ui/__tests__/**/*.test.{ts,tsx}',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/lib/**/*.ts'],
      exclude: ['src/lib/__tests__/**'],
    },
  },
});
