import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { CAPABILITY } from '@aiopsxpert/domain';
import { AssetNoteService, AddNoteDto } from './asset-note.service';

@ApiTags('Operational Memory')
@ApiBearerAuth('JWT')
@RequiresCapability(CAPABILITY.OPERATIONAL_MEMORY)
@Controller()
export class AssetNoteController {
  constructor(private readonly service: AssetNoteService) {}

  @Post('assets/:id/notes')
  @ApiOperation({ summary: 'Add an operational memory note to an asset' })
  @ApiBody({ type: Object })
  async addNote(
    @Param('id') assetId: string,
    @Body() body: Omit<AddNoteDto, 'assetId'>,
    @Request() req: any,
  ) {
    const authorId: string = req.user?.sub ?? req.tenantContext?.userId ?? 'unknown';
    const data = await this.service.add(authorId, { ...body, assetId });
    return { success: true, data };
  }

  @Get('assets/:id/notes')
  @ApiOperation({ summary: 'Get notes for an asset (pinned first, then recent)' })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  @ApiQuery({ name: 'includeUnpinned', type: Boolean, required: false })
  async listNotes(
    @Param('id') assetId: string,
    @Query('limit') limit?: string,
    @Query('includeUnpinned') includeUnpinned?: string,
  ) {
    const data = await this.service.listForAsset(assetId, {
      limit: limit ? parseInt(limit, 10) : 20,
      includeUnpinned: includeUnpinned !== 'false',
    });
    return { success: true, data };
  }

  @Post('notes/:id/pin')
  @ApiOperation({ summary: 'Pin an operational memory note for high visibility' })
  async pin(@Param('id') id: string) {
    const data = await this.service.pin(id);
    return { success: true, data };
  }

  @Get('notes/search')
  @ApiOperation({ summary: 'Search operational memory notes by tag across all assets' })
  @ApiQuery({ name: 'tag', type: String, required: true })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  async search(@Query('tag') tag: string, @Query('limit') limit?: string) {
    const data = await this.service.searchByTag(tag, limit ? parseInt(limit, 10) : 50);
    return { success: true, data };
  }

  @Get('notes/recent')
  @ApiOperation({ summary: 'Get recently added notes across all assets in this tenant' })
  @ApiQuery({ name: 'limit', type: Number, required: false })
  async recent(@Query('limit') limit?: string) {
    const data = await this.service.findRecent(limit ? parseInt(limit, 10) : 20);
    return { success: true, data };
  }
}
