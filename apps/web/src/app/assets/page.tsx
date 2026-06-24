"use client";

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CreateAssetDialog } from '@/components/assets/CreateAssetDialog';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MoreHorizontal, Power, Wrench, Truck, Activity, ClipboardList } from 'lucide-react';
import { assetClient } from '@/lib/api';
import { AssetResponseDto } from '@aiopsxpert/api-contracts';

import { TransferAssetModal } from '@/components/assets/TransferAssetModal';
import { PendingTransfersWidget } from '@/components/assets/PendingTransfersWidget';
import { PostmortemModal } from '@/components/assets/PostmortemModal';

import { useTranslations } from 'next-intl';

export default function AssetMasterPage() {
  const t = useTranslations('assets');
  const tc = useTranslations('common');
  const [assets, setAssets] = useState<AssetResponseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [postmortemModalOpen, setPostmortemModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<{id: string, name: string} | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get('create') === 'true') setCreateOpen(true);
  }, [searchParams]);

  // ... (inside the component body, around the actions column)
  const openTransferModal = (id: string, name: string) => {
    setSelectedAsset({ id, name });
    setTransferModalOpen(true);
  };

  const openPostmortemModal = (id: string, name: string) => {
    setSelectedAsset({ id, name });
    setPostmortemModalOpen(true);
  };


  useEffect(() => {
    assetClient.listAssets()
      .then(data => setAssets(Array.isArray(data) ? data : (data as any)?.data ?? []))
      .catch(() => setAssets([]))
      .finally(() => setLoading(false));
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Active</Badge>;
      case 'in_service': return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">In Service</Badge>;
      case 'maintenance': return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20">Maintenance</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getAssetIcon = (name: string) => {
    if (name.toLowerCase().includes('truck')) return <Truck className="text-blue-400" size={20} />;
    if (name.toLowerCase().includes('cnc')) return <Power className="text-purple-400" size={20} />;
    return <Wrench className="text-primary" size={20} />;
  };

  return (
    <div className="page-container space-y-6">
      <PendingTransfersWidget />

      <MasterViewContainer
        title={t('title')}
        onSearch={() => {}}
        onExport={() => {}}
        onAdd={() => setCreateOpen(true)}
      >
        {(viewMode) => (
          viewMode === 'table' ? (
            <div className="table-wrapper bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass overflow-hidden">
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-white/[0.02]">
                  <TableRow className="border-slate-200 dark:border-border hover:bg-transparent">
                    <TableHead className="w-[100px] text-slate-900 dark:text-white">{tc('id')}</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">{t('assetName')}</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">{tc('status')}</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">{t('ownership')}</TableHead>
                    <TableHead className="text-slate-900 dark:text-white">{tc('lastUpdated')}</TableHead>
                    <TableHead className="text-right text-slate-900 dark:text-white">{tc('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(Array.isArray(assets) ? assets : (assets?.data && Array.isArray(assets.data) ? assets.data : [])).map((asset) => (
                    <TableRow key={asset.id} className="border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-background transition-colors">
                      <TableCell className="font-medium text-slate-900 dark:text-white">#{asset.id.slice(0, 4)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-background flex items-center justify-center border border-slate-200 dark:border-border">
                            {getAssetIcon(asset.name)}
                          </div>
                          <div>
                            <div className="text-slate-900 dark:text-white font-medium">{asset.name}</div>
                            <div className="text-xs text-muted-foreground">{asset.description}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(asset.status)}</TableCell>
                      <TableCell>
                        <span className="capitalize">{asset.ownership}</span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(asset.updatedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:bg-primary/20 hover:text-primary text-muted-foreground"
                            onClick={() => openTransferModal(asset.id, asset.name)}
                            title="Transfer Asset"
                          >
                            <Truck className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:bg-rose-500/20 hover:text-rose-400 text-muted-foreground"
                            onClick={() => openPostmortemModal(asset.id, asset.name)}
                            title="Postmortem / Decision"
                          >
                            <ClipboardList className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="hover:bg-white/10 text-muted-foreground">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-500">
              {(Array.isArray(assets) ? assets : (assets?.data && Array.isArray(assets.data) ? assets.data : [])).map((asset) => (
                <Card key={asset.id} className="bg-white dark:bg-card border-slate-200 dark:border-border shadow-sm dark:shadow-none dark:glass hover:border-primary/50 transition-all group">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 group-hover:bg-primary group-hover:text-white transition-colors">
                        {getAssetIcon(asset.name)}
                      </div>
                      <CardTitle className="text-lg font-bold text-slate-900 dark:text-white font-heading">{asset.name}</CardTitle>
                    </div>
                    {getStatusBadge(asset.status)}
                  </CardHeader>
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{asset.description}</p>
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Activity size={14} className="text-primary" /> Health: 98%
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white">USD {asset.ownership === 'owned' ? 'Value High' : 'Monthly Fee'}</div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-4 border-t border-slate-200 dark:border-border flex justify-between items-center">
                    <span className="text-xs text-muted-foreground italic">Updated 2h ago</span>
                    <div className="flex gap-2">
                      <Button variant="ghost" className="text-muted-foreground hover:bg-primary/10 hover:text-primary h-8 px-3 text-xs" onClick={() => openTransferModal(asset.id, asset.name)}>
                        <Truck size={14} className="mr-1" /> Transfer
                      </Button>
                      <Button variant="ghost" className="text-muted-foreground hover:bg-rose-500/10 hover:text-rose-400 h-8 px-3 text-xs" onClick={() => openPostmortemModal(asset.id, asset.name)}>
                        <ClipboardList size={14} className="mr-1" /> Postmortem
                      </Button>
                      <Button variant="ghost" className="text-primary hover:bg-primary/10 h-8 px-3 text-xs" onClick={() => router.push(`/assets/${asset.id}`)}>
                        Details
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )
        )}
      </MasterViewContainer>
      
      {selectedAsset && (
        <TransferAssetModal
          isOpen={transferModalOpen}
          onClose={() => setTransferModalOpen(false)}
          assetId={selectedAsset.id}
          assetName={selectedAsset.name}
          onTransferInitiated={() => {}}
        />
      )}

      {selectedAsset && (
        <PostmortemModal
          isOpen={postmortemModalOpen}
          onClose={() => setPostmortemModalOpen(false)}
          assetId={selectedAsset.id}
          assetName={selectedAsset.name}
          onSaved={() => {}}
        />
      )}

      <CreateAssetDialog
        open={createOpen}
        onClose={() => { setCreateOpen(false); router.replace('/assets'); }}
        onSaved={() => { router.replace('/assets'); }}
      />
    </div>
  );
}
