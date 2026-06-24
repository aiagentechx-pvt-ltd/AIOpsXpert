import { Column, Entity, Index } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'assignment_log' })
export class AssignmentLogEntity extends BaseTenantEntity {


  @Column({ name: 'work_order_id' })
  workOrderId!: string;

  @Column({ name: 'selected_user_id' })
  selectedUserId!: string;

  @Column({ name: 'load_score', type: 'decimal', precision: 10, scale: 2 })
  loadScore!: number;

  @Column({ name: 'was_idle' })
  wasIdle!: boolean;

  @Column({ name: 'was_preempted' })
  wasPreempted!: boolean;

  @Column({ name: 'previous_task_id', nullable: true })
  previousTaskId?: string;

  @Column({ name: 'decision_reason' })
  decisionReason!: string;
}
