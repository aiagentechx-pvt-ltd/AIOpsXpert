import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseTenantEntity } from './base.entity';
import { UserSkill } from '@aiopsxpert/domain';
import { SkillEntity } from './skill.entity';

@Entity('user_skills')
export class UserSkillEntity extends BaseTenantEntity implements UserSkill {
  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ name: 'skill_id' })
  skillId!: string;

  @ManyToOne(() => SkillEntity)
  @JoinColumn({ name: 'skill_id' })
  skill?: SkillEntity;

  @Column({ name: 'proficiency_level', type: 'int' })
  proficiencyLevel!: number;

  @Column({ name: 'certified_at', type: 'timestamp', nullable: true })
  certifiedAt?: Date;

  @Column({ name: 'cert_expires_at', type: 'timestamp', nullable: true })
  certExpiresAt?: Date;
}
