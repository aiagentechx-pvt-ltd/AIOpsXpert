import { UserRole, WorkOrderType } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { INDIA_FACTORY_ACT_TEMPLATES, instantiateIndiaTemplates } from './india-factory-act-templates';

const TENANT_ID = '3f0c9a52-7d1e-4b86-9a34-5c2e8f1b6d70';

function instantiateWithCountedIds() {
  let lastId = 0;
  return instantiateIndiaTemplates(TENANT_ID, () => `id-${++lastId}`);
}

describe('instantiateIndiaTemplates', () => {
  it('#256 TC1 every checklist has an allowed operation type', () => {
    const { checklists } = instantiateWithCountedIds();

    expect(checklists).toHaveLength(6);
    for (const checklist of checklists) {
      expect(checklist).toMatchObject({ tenantId: TENANT_ID, operationType: WorkOrderType.Maintenance });
    }
  });

  it('#256 TC2 every task has an allowed role and a checklist', () => {
    const { checklists, tasks } = instantiateWithCountedIds();

    expect(tasks).toHaveLength(22);
    for (const task of tasks) {
      expect(task).toMatchObject({
        tenantId: TENANT_ID,
        assignedRole: UserRole.Mechanic,
        isMandatory: true,
        groupId: 1,
      });
    }
    for (const template of INDIA_FACTORY_ACT_TEMPLATES) {
      const checklist = checklists.find((candidate) => candidate.name === template.name);
      const taskNames = tasks
        .filter((task) => task.checklistTemplateId === checklist?.id)
        .map((task) => task.name);
      expect(taskNames).toEqual(template.tasks.map((task) => task.name));
    }
  });

  it('#256 TC3 the tasks of a checklist are numbered in order', () => {
    const { checklists, tasks } = instantiateWithCountedIds();
    const fencing = checklists.find((checklist) => checklist.name === 'Factory Act §21 — Fencing of Machinery');

    const fencingTasks = tasks.filter((task) => task.checklistTemplateId === fencing?.id);
    expect(fencingTasks.map((task) => [task.sequenceOrder, task.name])).toEqual([
      [1, 'Inspect fixed guards on rotating shafts and gears'],
      [2, 'Verify interlocks on access doors'],
      [3, 'Confirm warning signage and lockout-tagout points are visible'],
    ]);
    for (const checklist of checklists) {
      const sequence = tasks
        .filter((task) => task.checklistTemplateId === checklist.id)
        .map((task) => task.sequenceOrder);
      expect(sequence).toEqual(sequence.map((_, index) => index + 1));
    }
  });
});
