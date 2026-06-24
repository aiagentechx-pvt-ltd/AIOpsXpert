import type { TenantScoped } from './interfaces';

export type AssetNoteType =
  | 'resolution'
  | 'workaround'
  | 'observation'
  | 'vendor_tip'
  | 'escalation'
  | 'environmental';

export type AssetNoteVisibility = 'public' | 'org' | 'team';

export interface AssetNote extends TenantScoped {
  id: string;
  assetId: string;
  authorId: string;
  authorDesignation?: string;
  noteType: AssetNoteType;
  body: string;
  attachments: string[];
  linkedWorkOrderId?: string;
  linkedSparePartIds: string[];
  tags: string[];
  visibility: AssetNoteVisibility;
  isPinned: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

export const ASSET_NOTE_REPOSITORY = 'ASSET_NOTE_REPOSITORY';

export interface AssetNoteRepository {
  save(note: AssetNote): Promise<AssetNote>;
  findById(tenantId: string, id: string): Promise<AssetNote | null>;
  findByAsset(
    tenantId: string,
    assetId: string,
    options?: { limit?: number; includeUnpinned?: boolean },
  ): Promise<AssetNote[]>;
  findPinned(tenantId: string, assetId: string): Promise<AssetNote[]>;
  searchByTag(tenantId: string, tag: string, limit?: number): Promise<AssetNote[]>;
  findRecent(tenantId: string, limit?: number): Promise<AssetNote[]>;
  pin(tenantId: string, id: string): Promise<AssetNote>;
  update(tenantId: string, id: string, updates: Partial<AssetNote>): Promise<AssetNote>;
}
