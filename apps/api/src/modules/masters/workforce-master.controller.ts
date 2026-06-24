import { Controller, Get, Post, Body, Param, Put, Delete, Patch } from '@nestjs/common';
import { WorkforceService } from '../workforce/workforce.service';
import { RequirePermissions } from '../../common/guards/auth.guard';
import { 
  CreateDesignationRequest,
  UpdateDesignationRequest,
  CreateSkillRequest,
  UpdateSkillRequest,
  CreateAssignmentRuleRequest,
  UpdateAssignmentRuleRequest
} from '@aiopsxpert/api-contracts';

@Controller('masters')
@RequirePermissions('settings:manage')
export class WorkforceMasterController {
  constructor(private readonly workforceService: WorkforceService) {}

  // ===== Designations =====

  @Get('designations')
  listDesignations() {
    return this.workforceService.listDesignations();
  }

  @Post('designations')
  createDesignation(@Body() body: CreateDesignationRequest) {
    return this.workforceService.createDesignation(body);
  }

  @Patch('designations/:id')
  updateDesignation(@Param('id') id: string, @Body() body: UpdateDesignationRequest) {
    return this.workforceService.updateDesignation(id, body);
  }

  // ===== Skills =====

  @Get('skills')
  listSkills() {
    return this.workforceService.listSkills();
  }

  @Post('skills')
  createSkill(@Body() body: CreateSkillRequest) {
    return this.workforceService.createSkill(body);
  }

  @Patch('skills/:id')
  updateSkill(@Param('id') id: string, @Body() body: UpdateSkillRequest) {
    return this.workforceService.updateSkill(id, body);
  }

  // ===== Assignment Rules =====

  @Get('assignment-rules')
  listAssignmentRules() {
    return this.workforceService.listAssignmentRules();
  }

  @Post('assignment-rules')
  createAssignmentRule(@Body() body: CreateAssignmentRuleRequest) {
    return this.workforceService.createAssignmentRule(body);
  }

  @Patch('assignment-rules/:id')
  updateAssignmentRule(@Param('id') id: string, @Body() body: UpdateAssignmentRuleRequest) {
    return this.workforceService.updateAssignmentRule(id, body);
  }

  @Delete('assignment-rules/:id')
  deleteAssignmentRule(@Param('id') id: string) {
    return this.workforceService.deleteAssignmentRule(id);
  }

  @Patch('assignment-rules/:id/toggle')
  toggleAssignmentRule(@Param('id') id: string, @Body('isActive') isActive: boolean) {
    return this.workforceService.toggleAssignmentRule(id, isActive);
  }

  @Post('assignment-rules/reorder')
  reorderAssignmentRules(@Body('ruleIds') ruleIds: string[]) {
    return this.workforceService.reorderAssignmentRules(ruleIds);
  }
}
