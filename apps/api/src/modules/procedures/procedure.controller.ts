import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ProcedureService, RecordDeviationDto } from './procedure.service';
import { CreateProcedureRequest } from '@aiopsxpert/api-contracts';
import { RequiresCapability } from '../../common/decorators/requires-capability.decorator';
import { CAPABILITY } from '@aiopsxpert/domain';

@Controller('procedures')
export class ProcedureController {
  constructor(private readonly procedureService: ProcedureService) {}

  @Post()
  async createProcedure(@Body() body: CreateProcedureRequest) {
    return this.procedureService.createProcedure(body);
  }

  @Get()
  async listProcedures() {
    return this.procedureService.listProcedures();
  }

  @Get(':id')
  async getProcedureById(@Param('id') id: string) {
    return this.procedureService.getProcedureById(id);
  }

  @Post(':id/publish')
  async publishProcedure(@Param('id') id: string) {
    return this.procedureService.publishProcedure(id);
  }

  @Post(':id/archive')
  async archiveProcedure(@Param('id') id: string) {
    return this.procedureService.archiveProcedure(id);
  }

  @Post(':id/deviations')
  @RequiresCapability(CAPABILITY.SOP_INTELLIGENCE)
  async recordDeviation(@Param('id') id: string, @Body() body: RecordDeviationDto) {
    return this.procedureService.recordDeviation(id, body);
  }

  @Get(':id/deviations')
  @RequiresCapability(CAPABILITY.SOP_INTELLIGENCE)
  async getDeviations(@Param('id') id: string) {
    return this.procedureService.getDeviations(id);
  }
}
