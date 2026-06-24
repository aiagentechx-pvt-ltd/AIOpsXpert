import { randomUUID } from 'node:crypto';

export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export function createId(prefix?: string): string {
  const id = randomUUID();
  return prefix ? `${prefix}_${id}` : id;
}

export function minutesBetween(start: Date | string | undefined, end: Date | string | undefined): number | null {
  if (!start || !end) {
    return null;
  }

  const startTime = new Date(start).getTime();
  const endTime = new Date(end).getTime();

  if (Number.isNaN(startTime) || Number.isNaN(endTime)) {
    return null;
  }

  return Math.max(0, Math.round((endTime - startTime) / 60_000));
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function assertNever(value: never, message = 'Unhandled case'): never {
  throw new Error(`${message}: ${String(value)}`);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
