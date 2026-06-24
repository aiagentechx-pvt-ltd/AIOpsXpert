import { describe, it, expect, beforeEach } from 'vitest';
import { MigrationEngine } from './engine';
import { MigrationFieldMapping, MigrationSource } from '@aiopsxpert/domain';

describe('MigrationEngine', () => {
  let engine: MigrationEngine;

  beforeEach(() => {
    engine = new MigrationEngine();
  });

  describe('transformRow', () => {
    it('should correctly map fields from source to target', () => {
      const row = { 'Name': 'Pump A', 'Loc': 'Site 1' };
      const mappings: MigrationFieldMapping[] = [
        { sourceField: 'Name', targetField: 'name', isRequired: true },
        { sourceField: 'Loc', targetField: 'siteId', isRequired: true }
      ];

      const result = engine.transformRow(row, mappings);

      expect(result).toEqual({
        name: 'Pump A',
        siteId: 'Site 1'
      });
    });

    it('should use default values if source field is missing', () => {
      const row = { 'Name': 'Pump A' };
      const mappings: MigrationFieldMapping[] = [
        { sourceField: 'Name', targetField: 'name', isRequired: true },
        { sourceField: 'Loc', targetField: 'siteId', isRequired: false, defaultValue: 'DefaultSite' }
      ];

      const result = engine.transformRow(row, mappings);

      expect(result).toEqual({
        name: 'Pump A',
        siteId: 'DefaultSite'
      });
    });

    it('should throw error if required field is missing and has no default', () => {
      const row = { 'Name': 'Pump A' };
      const mappings: MigrationFieldMapping[] = [
        { sourceField: 'Name', targetField: 'name', isRequired: true },
        { sourceField: 'Loc', targetField: 'siteId', isRequired: true }
      ];

      expect(() => engine.transformRow(row, mappings)).toThrow('Missing required field: siteId (mapped from Loc)');
    });

    it('should apply transforms correctly', () => {
      const row = { 
        'Title': ' FIXED ME ', 
        'Active': 'Yes', 
        'Price': '10.5', 
        'Count': '5' 
      };
      const mappings: MigrationFieldMapping[] = [
        { sourceField: 'Title', targetField: 'title', isRequired: true, transform: 'trim' },
        { sourceField: 'Active', targetField: 'active', isRequired: true, transform: 'boolean' },
        { sourceField: 'Price', targetField: 'price', isRequired: true, transform: 'float' },
        { sourceField: 'Count', targetField: 'count', isRequired: true, transform: 'int' }
      ];

      const result = engine.transformRow(row, mappings);

      expect(result).toEqual({
        title: 'FIXED ME',
        active: true,
        price: 10.5,
        count: 5
      });
    });

    it('should handle date transform', () => {
      const row = { 'DateStr': '2023-01-01' };
      const mappings: MigrationFieldMapping[] = [
        { sourceField: 'DateStr', targetField: 'date', isRequired: true, transform: 'date' }
      ];

      const result = engine.transformRow(row, mappings);

      expect(result.date).toBeInstanceOf(Date);
      expect(result.date.getFullYear()).toBe(2023);
    });
  });
});
