import { Controller, UseGuards } from '@nestjs/common';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';

@Controller('public-api')
@UseGuards(ApiKeyGuard)
export class PublicApiController {}
