import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['libs/**/*.spec.ts', 'apps/**/*.spec.ts']
  },
  resolve: {
    alias: {
      '@aiopsxpert/api-contracts': path.resolve(__dirname, 'libs/api-contracts/src/index.ts'),
      '@aiopsxpert/assignment': path.resolve(__dirname, 'libs/assignment/src/index.ts'),
      '@aiopsxpert/audit': path.resolve(__dirname, 'libs/audit/src/index.ts'),
      '@aiopsxpert/auth': path.resolve(__dirname, 'libs/auth/src/index.ts'),
      '@aiopsxpert/database': path.resolve(__dirname, 'libs/database/src/index.ts'),
      '@aiopsxpert/domain': path.resolve(__dirname, 'libs/domain/src/index.ts'),
      '@aiopsxpert/event-bus': path.resolve(__dirname, 'libs/event-bus/src/index.ts'),
      '@aiopsxpert/integration': path.resolve(__dirname, 'libs/integration/src/index.ts'),
      '@aiopsxpert/ui': path.resolve(__dirname, 'libs/ui/src/index.ts'),
      '@aiopsxpert/utils': path.resolve(__dirname, 'libs/utils/src/index.ts'),
      '@aiopsxpert/workflow': path.resolve(__dirname, 'libs/workflow/src/index.ts'),
      '@aiopsxpert/calibration': path.resolve(__dirname, 'libs/calibration/src/index.ts'),
      '@aiopsxpert/evidence': path.resolve(__dirname, 'libs/evidence/src/index.ts'),
      '@aiopsxpert/esignature': path.resolve(__dirname, 'libs/esignature/src/index.ts'),
      '@aiopsxpert/process-workflow': path.resolve(__dirname, 'libs/process-workflow/src/index.ts'),
      '@aiopsxpert/warehouse': path.resolve(__dirname, 'libs/warehouse/src/index.ts'),
      '@aiopsxpert/gps': path.resolve(__dirname, 'libs/gps/src/index.ts'),
      '@aiopsxpert/preventive-maintenance': path.resolve(__dirname, 'libs/preventive-maintenance/src/index.ts'),
      '@aiopsxpert/cache': path.resolve(__dirname, 'libs/cache/src/index.ts'),
      '@aiopsxpert/ai': path.resolve(__dirname, 'libs/ai/src/index.ts')
    }
  }
});
