import { describe, expect, it } from 'vitest';
import { resolvePublicConfig } from './public-config';

/**
 * Regression: production images were built without NEXT_PUBLIC_API_URL /
 * NEXT_PUBLIC_IAM_URL, and the code silently fell back to localhost, so the
 * live site shipped http://localhost:8001 and http://localhost:3333 to every
 * browser and nobody could log in. Production config must now refuse such values
 * (Dockerfile.web additionally refuses to build the image with them).
 */
describe('resolvePublicConfig', () => {
  const production = {
    nodeEnv: 'production',
    apiUrl: 'https://api.aiopsxpert.com',
    iamUrl: 'https://auth.aiagentechx.com',
  };

  it('uses the configured URLs in production', () => {
    expect(resolvePublicConfig(production)).toEqual({
      apiBaseUrl: 'https://api.aiopsxpert.com',
      iamBaseUrl: 'https://auth.aiagentechx.com',
      mmsAppId: 'ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50',
    });
  });

  it.each(['apiUrl', 'iamUrl'] as const)('refuses a production build with %s unset', (key) => {
    expect(() => resolvePublicConfig({ ...production, [key]: undefined })).toThrow(/NEXT_PUBLIC_/);
  });

  it.each(['apiUrl', 'iamUrl'] as const)('refuses a production build with %s pointing at localhost', (key) => {
    expect(() => resolvePublicConfig({ ...production, [key]: 'http://localhost:8001' })).toThrow(/localhost/);
  });

  it('falls back to local servers outside production', () => {
    expect(resolvePublicConfig({ nodeEnv: 'development' })).toMatchObject({
      apiBaseUrl: 'http://localhost:3333',
      iamBaseUrl: 'http://localhost:8001',
    });
  });
});
