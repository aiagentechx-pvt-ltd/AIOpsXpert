import { Entity, Column, Index, Unique } from 'typeorm';
import { BaseTenantEntity } from './base.entity';

@Entity({ name: 'calibration_certificate' })
@Unique('UQ_calibration_certificate_tenant_number', ['tenantId', 'certificateNumber'])
export class CalibrationCertificateEntity extends BaseTenantEntity {
  @Index()
  @Column({ name: 'calibration_record_id', type: 'uuid' })
  calibrationRecordId!: string;

  @Column({ name: 'certificate_number' })
  certificateNumber!: string;

  @Column({ name: 'issued_by' })
  issuedBy!: string;

  @Column({ name: 'issued_at', type: 'timestamp' })
  issuedAt!: Date;

  @Column({ name: 'valid_until', type: 'timestamp' })
  validUntil!: Date;

  @Column({ name: 'document_url', nullable: true })
  documentUrl?: string;
}
