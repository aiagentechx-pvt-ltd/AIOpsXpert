import { 
  MigrationFieldMapping, 
  MigrationSource, 
  MigrationTemplate 
} from '@aiopsxpert/domain';

export class MigrationEngine {
  /**
   * Transforms a source row into a target object based on mappings.
   */
  transformRow(row: any, mappings: MigrationFieldMapping[]): any {
    const target: any = {};

    for (const mapping of mappings) {
      const sourceValue = row[mapping.sourceField];
      let transformedValue = sourceValue ?? mapping.defaultValue;

      if (mapping.transform && transformedValue !== undefined) {
        transformedValue = this.applyTransform(transformedValue, mapping.transform);
      }

      if (mapping.isRequired && (transformedValue === undefined || transformedValue === null || transformedValue === '')) {
        throw new Error(`Missing required field: ${mapping.targetField} (mapped from ${mapping.sourceField})`);
      }

      target[mapping.targetField] = transformedValue;
    }

    return target;
  }

  private applyTransform(value: any, transform: string): any {
    switch (transform) {
      case 'trim':
        return typeof value === 'string' ? value.trim() : value;
      case 'lowercase':
        return typeof value === 'string' ? value.toLowerCase() : value;
      case 'uppercase':
        return typeof value === 'string' ? value.toUpperCase() : value;
      case 'boolean':
        return value === 'true' || value === '1' || value === true || value === 'Yes';
      case 'date':
        return new Date(value);
      case 'float':
        return parseFloat(value);
      case 'int':
        return parseInt(value, 10);
      default:
        return value;
    }
  }
}

export const MIGRATION_TEMPLATES: MigrationTemplate[] = [
  {
    id: 'maintainx-assets',
    name: 'MaintainX Assets',
    source: MigrationSource.MaintainX,
    targetEntity: 'asset',
    mappings: [
      { sourceField: 'Name', targetField: 'name', isRequired: true },
      { sourceField: 'Description', targetField: 'description', isRequired: false },
      { sourceField: 'Serial Number', targetField: 'serialNumber', isRequired: false },
      { sourceField: 'Location', targetField: 'siteId', isRequired: true },
      { sourceField: 'Category', targetField: 'categoryId', isRequired: false },
      { sourceField: 'Model', targetField: 'modelNumber', isRequired: false },
    ]
  },
  {
    id: 'upkeep-work-orders',
    name: 'UpKeep Work Orders',
    source: MigrationSource.UpKeep,
    targetEntity: 'work-order',
    mappings: [
      { sourceField: 'Title', targetField: 'title', isRequired: true },
      { sourceField: 'Description', targetField: 'description', isRequired: false },
      { sourceField: 'Priority', targetField: 'priority', isRequired: true, transform: 'lowercase' },
      { sourceField: 'Asset Name', targetField: 'assetId', isRequired: true },
      { sourceField: 'Due Date', targetField: 'dueDate', isRequired: false, transform: 'date' },
    ]
  }
];
