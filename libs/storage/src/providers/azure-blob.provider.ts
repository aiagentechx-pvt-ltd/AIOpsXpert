import { StorageProvider, UploadInput, UploadResult } from '../storage.interface';
import { BlobServiceClient, ContainerClient } from '@azure/storage-blob';
import { createId } from '@aiopsxpert/utils';
import * as path from 'path';

export interface AzureBlobConfig {
  connectionString: string;
  containerName: string;
}

export class AzureBlobProvider implements StorageProvider {
  private readonly client: BlobServiceClient;
  private readonly containerClient: ContainerClient;

  constructor(private readonly config: AzureBlobConfig) {
    this.client = BlobServiceClient.fromConnectionString(config.connectionString);
    this.containerClient = this.client.getContainerClient(config.containerName);
  }

  async upload(input: UploadInput): Promise<UploadResult> {
    const ext = path.extname(input.fileName) || this.getExtensionFromMime(input.mimeType);
    const uniqueName = `${createId('file')}${ext}`;
    
    const relativeDir = path.posix.join(input.tenantId, input.folder || '');
    const key = path.posix.join(relativeDir, uniqueName);

    const blockBlobClient = this.containerClient.getBlockBlobClient(key);

    await blockBlobClient.uploadData(input.file, {
      blobHTTPHeaders: { blobContentType: input.mimeType }
    });

    return {
      url: blockBlobClient.url,
      key,
      size: input.file.length,
      mimeType: input.mimeType
    };
  }

  async delete(key: string): Promise<void> {
    const blockBlobClient = this.containerClient.getBlockBlobClient(key);
    await blockBlobClient.deleteIfExists();
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const blockBlobClient = this.containerClient.getBlockBlobClient(key);
    // Note: Generating SAS tokens requires more complex setup with Account SAS or User Delegation Key.
    // For simplicity, we assume blobs are public read or return the plain URL if SAS generation is not setup.
    return blockBlobClient.url;
  }

  private getExtensionFromMime(mimeType: string): string {
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/gif': '.gif',
      'application/pdf': '.pdf',
      'text/plain': '.txt'
    };
    return map[mimeType] || '';
  }
}
