import { BaseApiClient } from './base.client';

export class HierarchyClient extends BaseApiClient {
  public static readonly BASE_PATH = 'masters';
  public static readonly ROUTES = {
    SITE_SECTIONS: 'sites/:siteId/sections',
    SECTIONS: 'sections',
    SECTION_LOCATIONS: 'sections/:sectionId/locations',
    LOCATIONS: 'locations',
    ZONES: 'zones',
  } as const;

  constructor(baseUrl: string) {
    super(baseUrl);
  }

  async listSections(siteId: string): Promise<any[]> {
    return this.get<any[]>(`/${HierarchyClient.BASE_PATH}/${HierarchyClient.ROUTES.SITE_SECTIONS.replace(':siteId', siteId)}`);
  }

  async createSection(data: any): Promise<any> {
    return this.post<any>(`/${HierarchyClient.BASE_PATH}/${HierarchyClient.ROUTES.SECTIONS}`, data);
  }

  async listLocations(sectionId: string): Promise<any[]> {
    return this.get<any[]>(`/${HierarchyClient.BASE_PATH}/${HierarchyClient.ROUTES.SECTION_LOCATIONS.replace(':sectionId', sectionId)}`);
  }

  async createLocation(data: any): Promise<any> {
    return this.post<any>(`/${HierarchyClient.BASE_PATH}/${HierarchyClient.ROUTES.LOCATIONS}`, data);
  }

  async listZones(): Promise<any[]> {
    return this.get<any[]>(`/${HierarchyClient.BASE_PATH}/${HierarchyClient.ROUTES.ZONES}`);
  }

  async createZone(data: any): Promise<any> {
    return this.post<any>(`/${HierarchyClient.BASE_PATH}/${HierarchyClient.ROUTES.ZONES}`, data);
  }
}
