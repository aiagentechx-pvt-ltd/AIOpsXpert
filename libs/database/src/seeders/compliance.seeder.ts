import { DataSource } from 'typeorm';
import { ProcedureEntity } from '../entities/procedure.entity';
import { ProcedureStepEntity } from '../entities/procedure-step.entity';
import { ProcedureCategory, ProcedureStatus } from '@aiopsxpert/domain';
import { createId } from '@aiopsxpert/utils';

export async function seedComplianceTemplates(dataSource: DataSource, tenantId: string = 'tenant-default') {
  const procedureRepo = dataSource.getRepository(ProcedureEntity);
  const stepRepo = dataSource.getRepository(ProcedureStepEntity);

  const templates = [
    {
      title: 'Factory Act 1948 - Safety Inspection',
      description: 'Standard safety inspection as per Indian Factory Act 1948 Section 21.',
      category: ProcedureCategory.Safety,
      steps: [
        { title: 'Fencing of Machinery', instruction: 'Check if all dangerous parts of machinery are securely fenced.' },
        { title: 'Work on or near Machinery in Motion', instruction: 'Ensure only specially trained adult workers in tight fitting clothes are allowed.' },
        { title: 'Employment of Young Persons', instruction: 'Verify that no young person is working on dangerous machines.' }
      ]
    },
    {
      title: 'Boiler Act Compliance Check',
      description: 'Annual inspection checklist for industrial boilers as per Indian Boiler Act.',
      category: ProcedureCategory.Inspection,
      steps: [
        { title: 'Certificate Verification', instruction: 'Verify current Boiler Inspection Certificate is valid and displayed.' },
        { title: 'Safety Valve Test', instruction: 'Manually trigger safety valve to ensure proper relief at set pressure.' },
        { title: 'Hydraulic Test Record', instruction: 'Review the latest hydraulic test results for structural integrity.' }
      ]
    },
    {
      title: 'PESO - Petroleum Storage Safety',
      description: 'Safety guidelines for storage of petroleum products as per PESO (Explosives Dept).',
      category: ProcedureCategory.Safety,
      steps: [
        { title: 'Earthing & Bonding', instruction: 'Check electrical continuity of earthing and bonding connections.' },
        { title: 'Flame Arrestors', instruction: 'Inspect flame arrestors on vent pipes for any blockages or damage.' },
        { title: 'Static Electricity Precautions', instruction: 'Ensure all loading/unloading operations follow anti-static protocols.' }
      ]
    }
  ];

  for (const template of templates) {
    const procedure = procedureRepo.create({
      id: createId('proc'),
      tenantId,
      title: template.title,
      description: template.description,
      category: template.category,
      status: ProcedureStatus.Published,
      publishedAt: new Date()
    });

    const savedProcedure = await procedureRepo.save(procedure);

    for (let i = 0; i < template.steps.length; i++) {
      const step = stepRepo.create({
        id: createId('step'),
        tenantId,
        procedureId: savedProcedure.id,
        sequenceOrder: i + 1,
        title: template.steps[i].title,
        instruction: template.steps[i].instruction
      });
      await stepRepo.save(step);
    }
  }

  console.log(`[Seeder] Seeded ${templates.length} compliance templates for tenant ${tenantId}`);
}
