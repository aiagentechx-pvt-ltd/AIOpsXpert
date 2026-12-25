import { UserRole } from '@aiopsxpert/domain';
import { describe, expect, it } from 'vitest';
import { NABH_TEMPLATES, instantiateNabhTemplates } from './nabh-templates';

const TENANT_ID = '3f0c9a52-7d1e-4b86-9a34-5c2e8f1b6d70';

function instantiateWithCountedIds() {
  let lastId = 0;
  return instantiateNabhTemplates(TENANT_ID, () => `id-${++lastId}`);
}

describe('instantiateNabhTemplates', () => {
  it('#257 TC1 every task has an allowed role and a checklist', () => {
    const { checklists, tasks } = instantiateWithCountedIds();

    expect(checklists).toHaveLength(8);
    expect(tasks).toHaveLength(39);
    const checklistIds = checklists.map((checklist) => checklist.id);
    for (const task of tasks) {
      expect(task).toMatchObject({ tenantId: TENANT_ID, assignedRole: UserRole.Mechanic });
      expect(checklistIds).toContain(task.checklistTemplateId);
    }
  });

  it('#257 TC2 the tasks of a checklist keep their order', () => {
    const { checklists, tasks } = instantiateWithCountedIds();
    const patientFlow = checklists.find(
      (checklist) => checklist.name === 'NABH AAC — Patient Flow & Equipment Readiness Audit',
    );

    const patientFlowTasks = tasks.filter((task) => task.checklistTemplateId === patientFlow?.id);
    expect(
      patientFlowTasks.map((task) => [
        task.sequenceOrder,
        task.name,
        task.estimatedDurationMinutes,
        task.slaMinutes,
      ]),
    ).toEqual([
      [1, 'Verify A&E triage monitors are functional (SpO2, NIBP, Temp)', 20, 60],
      [2, 'Inspect stretcher mechanical locks and wheel brakes', 15, 60],
      [3, 'Confirm crash-cart location, seal integrity, and last defibrillator check date', 10, 30],
      [4, 'Validate bed-management system uptime and last downtime event', 20, 60],
    ]);
    for (const template of NABH_TEMPLATES) {
      const checklist = checklists.find((candidate) => candidate.name === template.name);
      const checklistTasks = tasks.filter((task) => task.checklistTemplateId === checklist?.id);
      expect(checklistTasks).toEqual(
        template.tasks.map((templateTask, index) =>
          expect.objectContaining({
            name: templateTask.name,
            estimatedDurationMinutes: templateTask.estimatedDurationMinutes,
            slaMinutes: templateTask.slaMinutes,
            sequenceOrder: index + 1,
          }),
        ),
      );
    }
  });
});
