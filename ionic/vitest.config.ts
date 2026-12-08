import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@core': resolve(__dirname, './src/core'),
      '@shared': resolve(__dirname, './src/shared'),
      '@features': resolve(__dirname, './src/features'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.spec.ts'],
    exclude: ['node_modules', 'dist'],
    poolOptions: {
      vmThreads: {
        singleThread: true,
      },
    },
    define: {
      '__ENVIRONMENT_PROD__': false,
    },
    alias: [
      {
        find: '../environments/environment',
        replacement: resolve(__dirname, './src/test/mock-environment.ts'),
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['html', 'lcov', 'text-summary', 'json'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/main.ts',
        'src/environments/**',
        'src/test/**'
      ]
    }
  }
});
