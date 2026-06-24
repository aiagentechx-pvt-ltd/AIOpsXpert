import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  PresignedUploadRequest,
  PresignedUploadResponse,
  TenantContext,
} from '@aiopsxpert/domain';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';

const PRESIGN_TTL_SECONDS = 15 * 60;

/**
 * Returns a presigned S3 PUT URL the mobile client can upload directly to.
 *
 * Attachment-first flow: the mobile client uploads via this URL, then sends
 * the dependent mutation (WO create, inspection, calibration) carrying the
 * returned `s3Key`. Mutation retries don't re-upload. Tenant key prefix
 * keeps cross-tenant leakage impossible at the bucket level.
 */
@ApiTags('Uploads')
@ApiBearerAuth('JWT')
@Controller('uploads')
export class PresignedUrlController {
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(private readonly tenantContext: TenantContext) {
    this.s3 = new S3Client({ region: process.env.AWS_REGION ?? 'ap-south-1' });
    this.bucket = process.env.UPLOADS_BUCKET ?? 'aiopsxpert-uploads';
  }

  @Post('presigned-url')
  async createPresignedUrl(@Body() body: PresignedUploadRequest): Promise<PresignedUploadResponse> {
    const tenantId = this.tenantContext.tenantId;
    const key = `tenants/${tenantId}/${body.scope}/${randomUUID()}`;
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: body.mimeType,
    });
    const uploadUrl = await getSignedUrl(this.s3, cmd, { expiresIn: PRESIGN_TTL_SECONDS });
    return {
      uploadUrl,
      s3Key: key,
      expiresAt: new Date(Date.now() + PRESIGN_TTL_SECONDS * 1000),
    };
  }
}
