import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CalibrationCertificate, CalibrationCertificateRepository } from '@aiopsxpert/domain';
import { CalibrationCertificateEntity } from '../entities/calibration-certificate.entity';

@Injectable()
export class TypeOrmCalibrationCertificateRepository implements CalibrationCertificateRepository {
  constructor(
    @InjectRepository(CalibrationCertificateEntity)
    private readonly repository: Repository<CalibrationCertificateEntity>
  ) {}

  async findById(tenantId: string, id: string): Promise<CalibrationCertificate | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, id, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByRecordId(tenantId: string, recordId: string): Promise<CalibrationCertificate | null> {
    const entity = await this.repository.findOne({
      where: { tenantId, calibrationRecordId: recordId, isDeleted: false }
    });
    return entity ? this.mapToDomain(entity) : null;
  }

  async findByAssetId(tenantId: string, assetId: string): Promise<CalibrationCertificate[]> {
    // This requires a join or a subquery if we don't store assetId on certificate.
    // For simplicity and following the spec, we might want to store assetId on certificate if needed,
    // but the spec says findByAssetId(tenantId, assetId).
    // Let's assume we can find it via records.
    // Or let's add assetId to the entity if it's cleaner.
    // Spec didn't have assetId in CALIBRATION_CERTIFICATE but had findByAssetId in repo.
    // I will use a query builder to join with records.
    
    const entities = await this.repository.createQueryBuilder('cert')
      .innerJoin('calibration_record', 'record', 'record.id = cert.calibration_record_id')
      .where('cert.tenant_id = :tenantId', { tenantId })
      .andWhere('record.asset_id = :assetId', { assetId })
      .andWhere('cert.is_deleted = false')
      .getMany();

    return entities.map(entity => this.mapToDomain(entity));
  }

  async save(certificate: CalibrationCertificate): Promise<CalibrationCertificate> {
    const entity = this.mapToEntity(certificate);
    const saved = await this.repository.save(entity);
    return this.mapToDomain(saved);
  }

  async generateNextCertificateNumber(tenantId: string): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `CAL-${year}-`;
    
    const latest = await this.repository.createQueryBuilder('cert')
      .where('cert.tenant_id = :tenantId', { tenantId })
      .andWhere('cert.certificate_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('cert.certificate_number', 'DESC')
      .getOne();

    let seq = 1;
    if (latest) {
      const lastSeq = parseInt(latest.certificateNumber.split('-')[2], 10);
      if (!isNaN(lastSeq)) {
        seq = lastSeq + 1;
      }
    }

    return `${prefix}${seq.toString().padStart(5, '0')}`;
  }

  private mapToDomain(entity: CalibrationCertificateEntity): CalibrationCertificate {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      calibrationRecordId: entity.calibrationRecordId,
      certificateNumber: entity.certificateNumber,
      issuedBy: entity.issuedBy,
      issuedAt: entity.issuedAt,
      validUntil: entity.validUntil,
      documentUrl: entity.documentUrl
    };
  }

  private mapToEntity(domain: CalibrationCertificate): CalibrationCertificateEntity {
    const entity = new CalibrationCertificateEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.calibrationRecordId = domain.calibrationRecordId;
    entity.certificateNumber = domain.certificateNumber;
    entity.issuedBy = domain.issuedBy;
    entity.issuedAt = domain.issuedAt;
    entity.validUntil = domain.validUntil;
    entity.documentUrl = domain.documentUrl;
    return entity;
  }
}
