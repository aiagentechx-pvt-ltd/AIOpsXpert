import { Controller, Post, UseInterceptors, UploadedFile, BadRequestException, Body, Inject } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { STORAGE_PROVIDER, TenantContext } from '@aiopsxpert/domain';
import { StorageProvider } from '@aiopsxpert/storage';
import { UploadFileResponse, BaseResponse } from '@aiopsxpert/api-contracts';

@Controller('uploads')
export class UploadController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storageProvider: StorageProvider,
    private readonly tenantContext: TenantContext
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile() file: any,
    @Body('folder') folder?: string
  ): Promise<BaseResponse<UploadFileResponse>> {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    // Enforce file size limits (10MB image, 50MB docs)
    const isImage = file.mimetype.startsWith('image/');
    const maxSize = isImage ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
    
    if (file.size > maxSize) {
      throw new BadRequestException(`File size exceeds the limit of ${isImage ? '10MB' : '50MB'}`);
    }

    const tenantId = this.tenantContext.tenantId;
    if (!tenantId) {
      throw new BadRequestException('Tenant context is missing');
    }

    const result = await this.storageProvider.upload({
      tenantId,
      file: file.buffer,
      fileName: file.originalname,
      mimeType: file.mimetype,
      folder
    });

    return {
      success: true,
      data: {
        url: result.url,
        key: result.key,
        mimeType: result.mimeType,
        size: result.size
      }
    };
  }
}
