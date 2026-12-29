import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WorkforceRepository, User, Pool, WorkerSession, UserRole, WorkerSessionStatus } from '@aiopsxpert/domain';
import { UserEntity, PoolEntity, WorkerSessionEntity } from '../entities/workforce.entity';

@Injectable()
export class TypeOrmWorkforceRepository implements WorkforceRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(PoolEntity)
    private readonly poolRepo: Repository<PoolEntity>,
    @InjectRepository(WorkerSessionEntity)
    private readonly sessionRepo: Repository<WorkerSessionEntity>,
  ) {}

  async findUserById(tenantId: string, id: string): Promise<User | null> {
    const entity = await this.userRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.mapToUserDomain(entity) : null;
  }

  async listUsersByTenant(tenantId: string): Promise<User[]> {
    const entities = await this.userRepo.find({ where: { tenantId, isDeleted: false } });
    return entities.map((e) => this.mapToUserDomain(e));
  }

  async countUsersByTenant(tenantId: string): Promise<number> {
    return this.userRepo.count({ where: { tenantId, isDeleted: false } });
  }

  async saveUser(user: User): Promise<User> {
    const entity = this.mapToUserEntity(user);
    const saved = await this.userRepo.save(entity);
    return this.mapToUserDomain(saved);
  }

  async findPoolById(tenantId: string, id: string): Promise<Pool | null> {
    const entity = await this.poolRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.mapToPoolDomain(entity) : null;
  }

  async listPoolsByTenant(tenantId: string): Promise<Pool[]> {
    const entities = await this.poolRepo.find({ where: { tenantId, isDeleted: false } });
    return entities.map((e) => this.mapToPoolDomain(e));
  }

  async savePool(pool: Pool): Promise<Pool> {
    const entity = this.mapToPoolEntity(pool);
    const saved = await this.poolRepo.save(entity);
    return this.mapToPoolDomain(saved);
  }

  async findWorkerSessionById(tenantId: string, id: string): Promise<WorkerSession | null> {
    const entity = await this.sessionRepo.findOne({ where: { tenantId, id, isDeleted: false } });
    return entity ? this.mapToSessionDomain(entity) : null;
  }

  async findActiveSessionByUser(tenantId: string, userId: string): Promise<WorkerSession | null> {
    const entity = await this.sessionRepo.findOne({
      where: { tenantId, userId, status: WorkerSessionStatus.Active, isDeleted: false },
    });
    return entity ? this.mapToSessionDomain(entity) : null;
  }

  async listActiveSessions(tenantId: string): Promise<WorkerSession[]> {
    const entities = await this.sessionRepo.find({
      where: { tenantId, status: WorkerSessionStatus.Active, isDeleted: false },
    });
    return entities.map((e) => this.mapToSessionDomain(e));
  }

  async saveWorkerSession(session: WorkerSession): Promise<WorkerSession> {
    const entity = this.mapToSessionEntity(session);
    const saved = await this.sessionRepo.save(entity);
    return this.mapToSessionDomain(saved);
  }

  private mapToUserDomain(entity: UserEntity): User {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      role: entity.role,
      skills: entity.skills,
      skillLevel: entity.skillLevel,
      deviceToken: entity.deviceToken,
      siteIds: entity.siteIds,
    };
  }

  private mapToUserEntity(domain: User): UserEntity {
    const entity = new UserEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.role = domain.role;
    entity.skills = domain.skills;
    entity.skillLevel = domain.skillLevel;
    entity.deviceToken = domain.deviceToken;
    // Never default to an empty list: it would open every site. Left undefined, `save` keeps what is stored.
    if (domain.siteIds !== undefined) entity.siteIds = domain.siteIds;
    return entity;
  }

  private mapToPoolDomain(entity: PoolEntity): Pool {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      name: entity.name,
      locationIds: entity.locationIds,
      skillType: entity.skillType,
    };
  }

  private mapToPoolEntity(domain: Pool): PoolEntity {
    const entity = new PoolEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.name = domain.name;
    entity.locationIds = domain.locationIds;
    entity.skillType = domain.skillType;
    return entity;
  }

  private mapToSessionDomain(entity: WorkerSessionEntity): WorkerSession {
    return {
      id: entity.id,
      tenantId: entity.tenantId,
      userId: entity.userId,
      poolId: entity.poolId,
      workDate: entity.workDate,
      shiftStart: entity.shiftStart,
      shiftEnd: entity.shiftEnd,
      checkinTime: entity.checkinTime,
      checkoutTime: entity.checkoutTime,
      status: entity.status,
      currentTaskId: entity.currentTaskId,
    };
  }

  private mapToSessionEntity(domain: WorkerSession): WorkerSessionEntity {
    const entity = new WorkerSessionEntity();
    entity.id = domain.id;
    entity.tenantId = domain.tenantId;
    entity.userId = domain.userId;
    entity.poolId = domain.poolId;
    entity.workDate = domain.workDate;
    entity.shiftStart = domain.shiftStart;
    entity.shiftEnd = domain.shiftEnd;
    entity.checkinTime = domain.checkinTime;
    entity.checkoutTime = domain.checkoutTime;
    entity.status = domain.status;
    entity.currentTaskId = domain.currentTaskId;
    return entity;
  }
}
