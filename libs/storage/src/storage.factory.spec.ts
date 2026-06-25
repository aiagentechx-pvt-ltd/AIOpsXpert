import { describe, expect, it } from 'vitest';
import { createStorageProvider } from './storage.factory';

describe('createStorageProvider', () => {
  it('creates a local storage provider', () => {
    const provider = createStorageProvider({ provider: 'local', local: { basePath: '/tmp/test-storage', baseUrl: 'http://localhost:3000' } });
    expect(provider).toBeDefined();
    expect(typeof provider.upload).toBe('function');
    expect(typeof provider.delete).toBe('function');
    expect(typeof provider.getSignedUrl).toBe('function');
  });

  it('throws when local config is missing', () => {
    expect(() => createStorageProvider({ provider: 'local' })).toThrow('Local storage configuration is missing');
  });

  it('throws when s3 config is missing', () => {
    expect(() => createStorageProvider({ provider: 's3' })).toThrow('S3 configuration is missing');
  });

  it('throws when azure config is missing', () => {
    expect(() => createStorageProvider({ provider: 'azure' })).toThrow('Azure Blob configuration is missing');
  });

  it('routes do-spaces to s3 provider when config is present', () => {
    const provider = createStorageProvider({
      provider: 'do-spaces',
      s3: {
        bucket: 'test-bucket',
        region: 'nyc3',
        endpoint: 'https://nyc3.digitaloceanspaces.com',
        credentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
      },
    });
    expect(provider).toBeDefined();
  });

  it('creates an s3 provider when config is present', () => {
    const provider = createStorageProvider({
      provider: 's3',
      s3: {
        bucket: 'test-bucket',
        region: 'us-east-1',
        credentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
      },
    });
    expect(provider).toBeDefined();
  });
});
