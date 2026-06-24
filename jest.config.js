const { createDefaultPreset } = require("ts-jest");

const tsJestTransformCfg = createDefaultPreset().transform;

const moduleNameMapper = {
  "@aiopsxpert/api-contracts": "<rootDir>/libs/api-contracts/src/index.ts",
  "@aiopsxpert/api-client": "<rootDir>/libs/api-client/src/index.ts",
  "@aiopsxpert/assignment": "<rootDir>/libs/assignment/src/index.ts",
  "@aiopsxpert/audit": "<rootDir>/libs/audit/src/index.ts",
  "@aiopsxpert/auth": "<rootDir>/libs/auth/src/index.ts",
  "@aiopsxpert/database": "<rootDir>/libs/database/src/index.ts",
  "@aiopsxpert/domain": "<rootDir>/libs/domain/src/index.ts",
  "@aiopsxpert/event-bus": "<rootDir>/libs/event-bus/src/index.ts",
  "@aiopsxpert/integration": "<rootDir>/libs/integration/src/index.ts",
  "@aiopsxpert/ui": "<rootDir>/libs/ui/src/index.ts",
  "@aiopsxpert/utils": "<rootDir>/libs/utils/src/index.ts",
  "@aiopsxpert/workflow": "<rootDir>/libs/workflow/src/index.ts",
  "@aiopsxpert/notification": "<rootDir>/libs/notification/src/index.ts",
  "@aiopsxpert/reporting": "<rootDir>/libs/reporting/src/index.ts",
  "@aiopsxpert/inventory": "<rootDir>/libs/inventory/src/index.ts",
  "@aiopsxpert/feature-flags": "<rootDir>/libs/feature-flags/src/index.ts",
  "@aiopsxpert/cache": "<rootDir>/libs/cache/src/index.ts",
  "@aiopsxpert/preventive-maintenance": "<rootDir>/libs/preventive-maintenance/src/index.ts",
  "@aiopsxpert/storage": "<rootDir>/libs/storage/src/index.ts",
  "@aiopsxpert/gps": "<rootDir>/libs/gps/src/index.ts",
  "@aiopsxpert/calibration": "<rootDir>/libs/calibration/src/index.ts",
  "@aiopsxpert/billing": "<rootDir>/libs/billing/src/index.ts",
  "@aiopsxpert/iot": "<rootDir>/libs/iot/src/index.ts",
  "@aiopsxpert/predictive": "<rootDir>/libs/predictive/src/index.ts",
  "@aiopsxpert/migration": "<rootDir>/libs/migration/src/index.ts",
  "@aiopsxpert/ai": "<rootDir>/libs/ai/src/index.ts",
};

/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  transform: {
    ...tsJestTransformCfg,
  },
  moduleNameMapper,
  testMatch: [
    "**/*.spec.ts",
    "**/*.test.ts",
  ],
  testPathIgnorePatterns: [
    "/node_modules/",
    "/dist/",
    "/.next/",
  ],
};