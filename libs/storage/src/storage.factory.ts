import { StorageProvider } from './storage.interface';
import { LocalStorageProvider, LocalStorageConfig } from './providers/local.provider';
import { S3StorageProvider, S3StorageConfig } from './providers/s3.provider';
import { AzureBlobProvider, AzureBlobConfig } from './providers/azure-blob.provider';

export interface StorageConfig {
  provider: 'local' | 's3' | 'do-spaces' | 'azure';
  local?: LocalStorageConfig;
  s3?: S3StorageConfig;
  azure?: AzureBlobConfig;
}

export function createStorageProvider(config: StorageConfig): StorageProvider {
  switch (config.provider) {
    case 'do-spaces':
    case 's3':
      if (!config.s3) throw new Error('S3 configuration is missing');
      return new S3StorageProvider(config.s3);
    case 'azure':
      if (!config.azure) throw new Error('Azure Blob configuration is missing');
      return new AzureBlobProvider(config.azure);
    case 'local':
    default:
      if (!config.local) throw new Error('Local storage configuration is missing');
      return new LocalStorageProvider(config.local);
  }
}
