import { Injectable, Logger } from '@nestjs/common';
import { DataSource, QueryRunner } from 'typeorm';

export interface LockHandle {
  queryRunner: QueryRunner;
  lockId: number;
}

@Injectable()
export class DistributedLockService {
  private readonly logger = new Logger(DistributedLockService.name);

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Generates a 64-bit integer lock ID from a string key using a simple hash function.
   * PostgreSQL advisory locks require a 64-bit integer (or two 32-bit integers).
   */
  private generateLockId(key: string): number {
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      const char = key.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash); // PostgreSQL xact_advisory_lock accepts 64-bit, we use a 32-bit positive integer here for simplicity.
  }

  /**
   * Acquires an exclusive advisory lock using PostgreSQL.
   * Returns a lock handle if successful, or null if the lock is already held.
   * The handle MUST be passed to releaseLock to free it.
   */
  async tryAcquireLock(key: string): Promise<LockHandle | null> {
    const lockId = this.generateLockId(key);
    const queryRunner = this.dataSource.createQueryRunner();
    
    await queryRunner.connect();
    
    try {
      const result = await queryRunner.query(`SELECT pg_try_advisory_lock($1) as locked`, [lockId]);
      
      if (result && result[0] && result[0].locked) {
        this.logger.debug(`Acquired lock for key: ${key} (id: ${lockId})`);
        return { queryRunner, lockId };
      } else {
        this.logger.debug(`Failed to acquire lock for key: ${key} (id: ${lockId})`);
        await queryRunner.release();
        return null;
      }
    } catch (error) {
      this.logger.error(`Error attempting to acquire lock for key: ${key}`, (error as Error).stack);
      await queryRunner.release();
      throw error;
    }
  }

  /**
   * Releases an advisory lock held by the given handle.
   */
  async releaseLock(handle: LockHandle): Promise<void> {
    try {
      await handle.queryRunner.query(`SELECT pg_advisory_unlock($1)`, [handle.lockId]);
      this.logger.debug(`Released lock (id: ${handle.lockId})`);
    } catch (error) {
      this.logger.error(`Error releasing lock (id: ${handle.lockId})`, (error as Error).stack);
    } finally {
      await handle.queryRunner.release();
    }
  }
}
