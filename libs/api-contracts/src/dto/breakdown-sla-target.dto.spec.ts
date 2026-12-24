// class-transformer reads decorator metadata, which the API's entry point loads; tests load it here.
import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { WorkOrderPriority } from '@aiopsxpert/domain';
import { SaveBreakdownSlaTargetsRequest } from './breakdown-sla-target.dto';

const highPriorityTarget = { priority: WorkOrderPriority.High, responseMinutes: 15, repairMinutes: 60 };

/** Full paths, such as `targets.0.priority`, because the fields of a target are nested in the request. */
function failedPaths(errors: ValidationError[], parentPath = ''): string[] {
  return errors.flatMap((error) => {
    const path = `${parentPath}${error.property}`;
    const nestedPaths = failedPaths(error.children ?? [], `${path}.`);
    return error.constraints ? [path, ...nestedPaths] : nestedPaths;
  });
}

async function failedPathsWhenSaving(targets: unknown): Promise<string[]> {
  return failedPaths(await validate(plainToInstance(SaveBreakdownSlaTargetsRequest, { targets })));
}

describe('Breakdown SLA target request contracts (#88)', () => {
  it.each(['responseMinutes', 'repairMinutes'])('#88 TC1 targets are whole minutes between 1 and 43200 (%s)', async (field) => {
    for (const refusedMinutes of [0, -5, 1.5, 43_201]) {
      expect(await failedPathsWhenSaving([{ ...highPriorityTarget, [field]: refusedMinutes }])).toEqual([`targets.0.${field}`]);
    }
    for (const acceptedMinutes of [1, 43_200]) {
      expect(await failedPathsWhenSaving([{ ...highPriorityTarget, [field]: acceptedMinutes }])).toEqual([]);
    }
  });

  it('#88 TC2 each priority appears once', async () => {
    const oneTargetPerPriority = Object.values(WorkOrderPriority).map((priority) => ({ ...highPriorityTarget, priority }));

    expect(await failedPathsWhenSaving([highPriorityTarget, { ...highPriorityTarget, repairMinutes: 90 }])).toEqual(['targets']);
    expect(await failedPathsWhenSaving(oneTargetPerPriority)).toEqual([]);
  });

  it('#88 TC3 only known priorities are accepted', async () => {
    expect(await failedPathsWhenSaving([{ ...highPriorityTarget, priority: 'urgent' }])).toEqual(['targets.0.priority']);
  });

  it('#88 a save needs a list of one or more targets', async () => {
    expect(await failedPathsWhenSaving([])).toEqual(['targets']);
    expect(await failedPathsWhenSaving(undefined)).toEqual(['targets']);
    expect(await failedPathsWhenSaving([[highPriorityTarget]])).toEqual(['targets']);
  });

  it('#88 the version the user saw is optional, and a whole number from 1 when sent', async () => {
    expect(await failedPathsWhenSaving([{ ...highPriorityTarget, expectedVersion: 2 }])).toEqual([]);
    for (const refusedVersion of [0, 1.5]) {
      expect(await failedPathsWhenSaving([{ ...highPriorityTarget, expectedVersion: refusedVersion }])).toEqual([
        'targets.0.expectedVersion',
      ]);
    }
  });
});
