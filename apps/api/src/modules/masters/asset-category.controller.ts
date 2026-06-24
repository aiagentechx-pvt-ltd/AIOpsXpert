import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AssetCategoryService } from './asset-category.service';
import { AssetCategoryApprovalStatus } from '@aiopsxpert/domain';

@ApiTags('Asset Categories')
@ApiBearerAuth('JWT')
@Controller('masters/asset-categories')
export class AssetCategoryController {
  constructor(private readonly categoryService: AssetCategoryService) {}

  @Get()
  @ApiOperation({ summary: 'List asset categories, optionally filtered by approval status' })
  @ApiQuery({ name: 'approvalStatus', enum: ['draft', 'active', 'restricted', 'retired'], required: false })
  listCategories(@Query('approvalStatus') approvalStatus?: AssetCategoryApprovalStatus) {
    return this.categoryService.listCategories(approvalStatus);
  }

  @Post()
  createCategory(@Body() body: any) {
    return this.categoryService.createCategory(body);
  }

  /**
   * Admin endpoint to update the approval status of a medical equipment category.
   * Used in the "Active & Approved Asset Master List" settings page.
   */
  @Patch(':id/approval')
  @ApiOperation({ summary: 'Update approval status of an asset category (admin only)' })
  async updateApproval(
    @Param('id') id: string,
    @Body()
    body: {
      approvalStatus: AssetCategoryApprovalStatus;
      regulatoryApprovals?: string[];
      approvedBy?: string;
    },
  ) {
    const data = await this.categoryService.updateApproval(id, body);
    return { success: true, data };
  }
}
