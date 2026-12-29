import { describe, expect, it } from 'vitest';
import { declaredEntities, readSource } from './entity-scanner';

describe('entity scanner', () => {
  it('#323 TC1 an entity decorator inside a block comment is not an entity', () => {
    const sourceText = `
/*
@Entity('pumps_before')
export class EarlierPumpEntity {}
*/
@Entity('pumps')
export class PumpEntity {}`;

    expect(declaredEntities({ fileName: 'pump.entity.ts', sourceText })).toEqual([
      { className: 'PumpEntity', fileName: 'pump.entity.ts' },
    ]);
  });

  it('#323 TC2 every entity class in a file is found, and other classes are not', () => {
    const sourceText = `
@Entity('pumps')
export class PumpEntity {}

export class PumpReading {}

@Entity({ name: 'fans' })
export class FanEntity {}`;

    expect(declaredEntities({ fileName: 'machines.entity.ts', sourceText })).toEqual([
      { className: 'PumpEntity', fileName: 'machines.entity.ts' },
      { className: 'FanEntity', fileName: 'machines.entity.ts' },
    ]);
  });

  it('#323 TC4 a missing source file is named in the error', () => {
    expect(() => readSource('/no-such-folder/pump.entity.ts')).toThrow('Cannot read /no-such-folder/pump.entity.ts');
  });
});
