import { NotificationChannel, NotificationStatus, NotificationType, User, UserRole } from '@aiopsxpert/domain';
import { v4 as uuidv4 } from 'uuid';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppDataSource } from '../data-source';
import { NotificationPreferenceEntity } from '../entities/notification-preference.entity';
import { NotificationEntity } from '../entities/notification.entity';
import { PoolEntity, UserEntity, WorkerSessionEntity } from '../entities/workforce.entity';
import { TypeOrmNotificationRepository } from './typeorm-notification.repository';
import { TypeOrmWorkforceRepository } from './typeorm-workforce.repository';

/** What tells the supervisors of a site about a new work order. Needs DATABASE_URL to name a migrated database. */
describe('Sites of a user and the notification of a new work order', () => {
  const TENANT_ID = uuidv4();
  const SITE_IDS = ['site-1', 'site-2'];

  let workforceRepo: TypeOrmWorkforceRepository;

  beforeAll(async () => {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    workforceRepo = new TypeOrmWorkforceRepository(
      AppDataSource.getRepository(UserEntity),
      AppDataSource.getRepository(PoolEntity),
      AppDataSource.getRepository(WorkerSessionEntity),
    );
  });

  afterEach(async () => {
    await AppDataSource.getRepository(UserEntity).delete({ tenantId: TENANT_ID });
    await AppDataSource.getRepository(NotificationEntity).delete({ tenantId: TENANT_ID });
  });

  afterAll(async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  });

  /** A user as a caller knows them that has no sites to give. */
  function supervisor(): User {
    return {
      id: uuidv4(),
      tenantId: TENANT_ID,
      name: 'Supervisor',
      role: UserRole.Supervisor,
      skills: [],
      skillLevel: 1,
    };
  }

  async function storedSiteIds(userId: string): Promise<string[] | undefined> {
    const user = await workforceRepo.findUserById(TENANT_ID, userId);
    return user?.siteIds;
  }

  it('#369 TC1 a user keeps their sites', async () => {
    const user = supervisor();

    await workforceRepo.saveUser({ ...user, siteIds: SITE_IDS });

    expect(await storedSiteIds(user.id)).toEqual(SITE_IDS);
  });

  it('#369 TC1 an empty list replaces the stored sites', async () => {
    const user = supervisor();
    await workforceRepo.saveUser({ ...user, siteIds: SITE_IDS });

    await workforceRepo.saveUser({ ...user, siteIds: [] });

    expect(await storedSiteIds(user.id)).toEqual([]);
  });

  it('#369 TC2 an existing user has no sites listed', async () => {
    const user = supervisor();
    // Like a user from before the column, this row does not name its sites, so the database fills them in.
    await AppDataSource.getRepository(UserEntity).insert(user);

    expect(await storedSiteIds(user.id)).toEqual([]);
  });

  it('#369 TC3 saving a user without sites leaves them', async () => {
    const user = supervisor();
    await workforceRepo.saveUser({ ...user, siteIds: SITE_IDS });

    const saved = await workforceRepo.saveUser({ ...user, name: 'New name' });

    const stored = await workforceRepo.findUserById(TENANT_ID, user.id);
    expect(stored).toMatchObject({ name: 'New name', siteIds: SITE_IDS });
    // An empty list here would say "every site" about a user of two sites.
    expect(saved.siteIds).toBeUndefined();
  });

  it('#369 TC4 a new work order notification is stored', async () => {
    const recipientUserId = uuidv4();
    const notificationRepo = new TypeOrmNotificationRepository(
      AppDataSource.getRepository(NotificationEntity),
      AppDataSource.getRepository(NotificationPreferenceEntity),
    );
    await notificationRepo.create({
      id: uuidv4(),
      tenantId: TENANT_ID,
      recipientUserId,
      channel: NotificationChannel.InApp,
      type: NotificationType.WorkOrderCreated,
      title: 'New work order',
      body: 'Pump 4 leaks',
      status: NotificationStatus.Pending,
    });

    const unread = await notificationRepo.findUnreadByUser(TENANT_ID, recipientUserId);

    expect(unread.map(({ type }) => type)).toEqual([NotificationType.WorkOrderCreated]);
  });
});
