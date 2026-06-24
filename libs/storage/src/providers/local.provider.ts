import * as fs from 'fs';
import * as path from 'path';
import { StorageProvider, UploadInput, UploadResult } from '../storage.interface';
import { createId } from '@aiopsxpert/utils';

export interface LocalStorageConfig {
  basePath: string;
  baseUrl: string;
}

export class LocalStorageProvider implements StorageProvider {
  constructor(private readonly config: LocalStorageConfig) {
    if (!fs.existsSync(this.config.basePath)) {
      fs.mkdirSync(this.config.basePath, { recursive: true });
    }
  }

  async upload(input: UploadInput): Promise<UploadResult> {
    const ext = path.extname(input.fileName) || this.getExtensionFromMime(input.mimeType);
    const uniqueName = `${createId('file')}${ext}`;
    
    // Structure: /uploads/{tenantId}/{folder?}/{uniqueName}
    const relativeDir = path.join(input.tenantId, input.folder || '');
    const absoluteDir = path.join(this.config.basePath, relativeDir);
    
    if (!fs.existsSync(absoluteDir)) {
      fs.mkdirSync(absoluteDir, { recursive: true });
    }

    const key = path.posix.join(relativeDir, uniqueName);
    const absolutePath = path.join(absoluteDir, uniqueName);

    await fs.promises.writeFile(absolutePath, input.file);

    return {
      url: `${this.config.baseUrl}/uploads/${key}`,
      key,
      size: input.file.length,
      mimeType: input.mimeType
    };
  }

  async delete(key: string): Promise<void> {
    const absolutePath = path.join(this.config.basePath, key);
    if (fs.existsSync(absolutePath)) {
      await fs.promises.unlink(absolutePath);
    }
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    // Local storage doesn't need signing if files are public, 
    // but we can just return the direct URL for simplicity.
    return `${this.config.baseUrl}/uploads/${key}`;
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
