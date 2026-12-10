import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    maxWorkers: 4,
    testTimeout: 15000,
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      include: [
        'src/cli/commandChecker.ts',
        'src/cli/tui/NexusTuiApp.tsx',
        'src/shared/cliArgs.ts',
        'src/shared/commandArgs.ts',
        'src/shared/creatorListUtils.ts',
        'src/shared/designSystem.ts',
        'src/shared/externalToolCatalog.ts',
        'src/shared/logRingBuffer.ts',
        'src/shared/projectCatalog.ts',
        'src/shared/semverBump.ts',
        'src/shared/toolRegistry.ts',
        'src/shared/version.ts',
        'src/renderer/src/theme.ts',
        'src/renderer/src/utils/cockpitViewModel.ts',
        'src/main/creator/environmentManager.ts',
        'src/main/creator/preflightCheck.ts',
        'src/main/creator/projectScaffolder.ts',
        'src/main/creator/registryApi.ts',
        'src/main/creator/scaffoldPlan.ts',
        'src/main/engine/envLoader.ts',
        'src/main/engine/pipelineExporter.ts',
        'src/main/engine/runnerEnv.ts',
        'src/main/adapters/multiEcosystemAdapters.ts',
        'src/main/adapters/nodeAdapter.ts',
        'src/main/scanner/gitStatusReader.ts',
        'src/main/system/cliManager.ts'
      ],
      thresholds: {
        perFile: true,
        lines: 100,
        statements: 100,
        functions: 100,
        branches: 100
      }
    }
  }
});
