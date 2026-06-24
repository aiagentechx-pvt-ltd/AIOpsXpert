import { StorageProvider, UploadInput, UploadResult } from '../storage.interface';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createId } from '@aiopsxpert/utils';
import * as path from 'path';

export interface S3StorageConfig {
  region: string;
  credentials: {
    accessKeyId: string;
    secretAccessKey: string;
  };
  endpoint?: string;
  bucket: string;
  forcePathStyle?: boolean;
}

export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(private readonly config: S3StorageConfig) {
    this.bucket = config.bucket;
    this.client = new S3Client({
      region: config.region,
      credentials: config.credentials,
      endpoint: config.endpoint,
      forcePathStyle: config.forcePathStyle
    });
  }

  async upload(input: UploadInput): Promise<UploadResult> {
    const ext = path.extname(input.fileName) || this.getExtensionFromMime(input.mimeType);
    const uniqueName = `${createId('file')}${ext}`;
    
    // Structure: {tenantId}/{folder?}/{uniqueName}
    const relativeDir = path.posix.join(input.tenantId, input.folder || '');
    const key = path.posix.join(relativeDir, uniqueName);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: input.file,
      ContentType: input.mimeType,
      ACL: 'public-read' // Assumes DO Spaces / S3 bucket allows public read for uploaded files
    });

    await this.client.send(command);

    // Compute public URL. 
    // For DO Spaces it's usually https://<bucket>.<endpoint>/<key>
    // For AWS it's usually https://<bucket>.s3.<region>.amazonaws.com/<key>
    let baseUrl = '';
    if (this.config.endpoint) {
      // Handle custom endpoints like DO Spaces
      const url = new URL(this.config.endpoint);
      baseUrl = `${url.protocol}//${this.bucket}.${url.host}`;
    } else {
      baseUrl = `https://${this.bucket}.s3.${this.config.region}.amazonaws.com`;
    }

    return {
      url: `${baseUrl}/${key}`,
      key,
      size: input.file.length,
      mimeType: input.mimeType
    };
  }

  async delete(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key
    });
    await this.client.send(command);
  }

  async getSignedUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key
    });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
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
