import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { AssetCategorySkillRequirement } from '@aiopsxpert/domain';
import { SkillEntity } from './skill.entity';

@Entity('asset_category_skill_requirements')
export class SkillRequirementEntity extends BaseTenantEntity implements AssetCategorySkillRequirement {
  @Column({ name: 'asset_category_id' })
  assetCategoryId!: string;

  @Column({ name: 'skill_id' })
  skillId!: string;

  @ManyToOne(() => SkillEntity)
  @JoinColumn({ name: 'skill_id' })
  skill?: SkillEntity;

  @Column({ name: 'min_proficiency', type: 'int' })
  minProficiency!: number;

  @Column({ name: 'is_mandatory', default: true })
  isMandatory!: boolean;
}
