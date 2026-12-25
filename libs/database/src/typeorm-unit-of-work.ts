import { AsyncLocalStorage } from 'async_hooks';
import { setImmediate as nextTurn } from 'timers/promises';
import { Logger } from '@nestjs/common';
import { DataSource, ObjectLiteral, QueryRunner, Repository } from 'typeorm';
import { UnitOfWork } from '@aiopsxpert/domain';

/** The transaction of the unit of work the current code was started from. */
const currentTransaction = new AsyncLocalStorage<RunningTransaction>();

/**
 * Stores the calls that repositories make through `inUnitOfWork` together or not at all. When one of them fails, the
 * unit of work fails with that error, even if `work` caught it. That includes calls of event listeners `work` sets off.
 *
 * A repository that does not use `inUnitOfWork` saves on its own connection and is not rolled back.
 * A unit of work started inside another one is a separate transaction.
 */
export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    try {
      await queryRunner.startTransaction();
      return await this.runAndCommit(new RunningTransaction(queryRunner), work);
    } finally {
      await queryRunner.release();
    }
  }

  private async runAndCommit<T>(transaction: RunningTransaction, work: () => Promise<T>): Promise<T> {
    try {
      const result = await currentTransaction.run(transaction, work);
      await transaction.commit();
      return result;
    } catch (error) {
      await transaction.rollBack(error);
      throw error;
    }
  }
}

/**
 * Runs one repository call inside the running unit of work, or on a normal connection when there is none.
 * Inside `call`, use only the repository it receives: `this.repository` is outside the transaction.
 * A read that must still work after a failed write belongs in the same call, because later calls are refused.
 * Do not nest calls: both would wait for each other forever.
 */
export function inUnitOfWork<Entity extends ObjectLiteral, Result>(
  repository: Repository<Entity>,
  call: (repository: Repository<Entity>) => Promise<Result>
): Promise<Result> {
  const transaction = currentTransaction.getStore();
  return transaction ? transaction.run(repository, call) : call(repository);
}

/**
 * Runs its calls one at a time: TypeORM numbers savepoints with one counter per connection, which calls running
 * side by side would mix up. After a failed call the later ones fail with the same error, because PostgreSQL
 * accepts nothing more in that transaction and answers a commit with a silent rollback.
 */
class RunningTransaction {
  private readonly logger = new Logger(RunningTransaction.name);
  private lastCall: Promise<unknown> = Promise.resolve();
  private committing?: Promise<void>;

  constructor(private readonly queryRunner: QueryRunner) {}

  run<Entity extends ObjectLiteral, Result>(
    repository: Repository<Entity>,
    call: (repository: Repository<Entity>) => Promise<Result>
  ): Promise<Result> {
    // Work that was not awaited can outlive its unit of work, whose connection is then released. It uses a normal
    // connection, but only after the commit: so it sees what was stored, and fails if the commit failed.
    if (this.committing) return this.committing.then(() => call(repository));

    const result = this.lastCall.then(() => call(this.queryRunner.manager.getRepository(repository.target)));
    this.lastCall = result;
    return result;
  }

  /** Waits for the calls made so far and for those that follow directly from them. Throws the error of a failed call. */
  async commit(): Promise<void> {
    let awaitedCall: Promise<unknown>;
    do {
      awaitedCall = this.lastCall;
      await awaitedCall;
      // Lets work that waited for this call make its next one.
      await nextTurn();
    } while (awaitedCall !== this.lastCall);

    this.committing = this.queryRunner.commitTransaction();
    await this.committing;
  }

  /** Undoes everything and lets later calls fail with `cause`. Never throws, so that the caller can report `cause`. */
  async rollBack(cause: unknown): Promise<void> {
    // A failed call was already reported to whoever made it.
    const runningCalls = this.lastCall.catch(() => undefined);
    const refusal = runningCalls.then(() => Promise.reject(cause));
    // Nobody may make a later call, and an unhandled rejection would stop the process.
    refusal.catch(() => undefined);
    // Set before waiting, so that calls made in the meantime are refused too.
    this.lastCall = refusal;

    await runningCalls;
    try {
      await this.queryRunner.rollbackTransaction();
    } catch (rollbackError) {
      this.logger.error('Unit of work rollback failed', rollbackError instanceof Error ? rollbackError.stack : String(rollbackError));
    }
  }
}
