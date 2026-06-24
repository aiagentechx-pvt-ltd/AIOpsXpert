import { Controller, Get } from '@nestjs/common';
import { AdminService } from './admin.service';
import { RequirePermissions } from '../../common/guards/auth.guard';

@Controller('admin')
@RequirePermissions('admin:health')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('health-scores')
  getHealthScores() {
    return this.adminService.getHealthScores();
  }
}
