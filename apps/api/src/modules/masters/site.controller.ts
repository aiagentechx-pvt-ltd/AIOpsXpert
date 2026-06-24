import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { PlanEnforcementGuard, RequirePlanLimit } from '../pricing/plan-enforcement.guard';
import { SiteService } from './site.service';
import { CreateSiteDto } from '@aiopsxpert/api-contracts';

@Controller('sites')
export class SiteController {
  constructor(private readonly siteService: SiteService) {}

  @Post()
  @UseGuards(PlanEnforcementGuard)
  @RequirePlanLimit('site')
  createSite(@Body() body: CreateSiteDto) {
    return this.siteService.createSite(body);
  }

  @Get()
  listSites() {
    return this.siteService.listSites();
  }

  @Get(':id')
  getSite(@Param('id') id: string) {
    return this.siteService.getSite(id);
  }

  @Patch(':id')
  updateSite(@Param('id') id: string, @Body() body: Partial<CreateSiteDto>) {
    return this.siteService.updateSite(id, body);
  }

  @Delete(':id')
  deleteSite(@Param('id') id: string) {
    return this.siteService.deleteSite(id);
  }
}
