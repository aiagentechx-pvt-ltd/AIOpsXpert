"use client";

import React, { useEffect, useState } from 'react';
import { MasterViewContainer } from '@/components/MasterViewContainer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiKeyClient } from '@/lib/api';
import { Key, Plus, Trash2, Copy, CheckCircle2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScope, setNewKeyScope] = useState('read_only');
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchKeys();
  }, []);

  const fetchKeys = async () => {
    try {
      const data = await apiKeyClient.listKeys();
      setKeys(data || []);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      const result = await apiKeyClient.createKey({ name: newKeyName, scope: newKeyScope });
      setCreatedKey(result.key);
      await fetchKeys();
    } catch (error) {
    }
  };

  const handleRevoke = async (id: string) => {
    if (confirm('Are you sure you want to revoke this API key? This action cannot be undone.')) {
      try {
        await apiKeyClient.revokeKey(id);
        await fetchKeys();
      } catch (error) {
      }
    }
  };

  const handleCopy = () => {
    if (createdKey) {
      navigator.clipboard.writeText(createdKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setNewKeyName('');
    setNewKeyScope('read_only');
    setCreatedKey(null);
  };

  return (
    <div className="page-container space-y-8 animate-in fade-in duration-700">
      <MasterViewContainer
        title="API Keys"
        onSearch={() => {}}
        hideActions={true}
        customActions={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="btn-premium">
                <Plus className="mr-2 h-4 w-4" /> Generate New Key
              </Button>
            </DialogTrigger>
            <DialogContent className="glass border-border text-white max-w-md">
              <DialogHeader>
                <DialogTitle>Generate New API Key</DialogTitle>
                <DialogDescription className="text-white/60">
                  API keys provide programmatic access to your tenant data.
                </DialogDescription>
              </DialogHeader>
              
              {createdKey ? (
                <div className="space-y-4 py-4">
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg space-y-2">
                    <p className="text-sm text-emerald-400 font-medium flex items-center gap-2">
                      <CheckCircle2 size={16} /> Key Generated Successfully
                    </p>
                    <p className="text-xs text-white/60">
                      Please copy this key and store it securely. For security reasons, it will not be shown again.
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <code className="flex-1 p-2 bg-black/40 rounded text-sm font-mono break-all text-white/90">
                        {createdKey}
                      </code>
                      <Button variant="outline" size="icon" onClick={handleCopy} className="shrink-0 border-white/20 hover:bg-white/10">
                        {copied ? <CheckCircle2 size={16} className="text-emerald-500" /> : <Copy size={16} />}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Key Name</Label>
                    <Input 
                      placeholder="e.g. ERP Integration" 
                      value={newKeyName} 
                      onChange={(e) => setNewKeyName(e.target.value)}
                      className="bg-black/20 border-border text-white"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Permissions Scope</Label>
                    <Select value={newKeyScope} onValueChange={setNewKeyScope}>
                      <SelectTrigger className="bg-black/20 border-border text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="read_only">Read Only</SelectItem>
                        <SelectItem value="read_write">Read & Write</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <DialogFooter>
                {createdKey ? (
                  <Button onClick={closeDialog} className="btn-premium w-full">Done</Button>
                ) : (
                  <>
                    <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
                    <Button onClick={handleCreate} className="btn-premium" disabled={!newKeyName}>Generate Key</Button>
                  </>
                )}
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      >
        {() => (
          <Card className="glass border-border shadow-xl overflow-hidden">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2">
                <Key className="text-primary" size={20} />
                Active API Keys
              </CardTitle>
              <CardDescription>Manage keys used for external integrations.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-background">
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-white">Name</TableHead>
                    <TableHead className="text-white">Prefix</TableHead>
                    <TableHead className="text-white">Scope</TableHead>
                    <TableHead className="text-white">Created</TableHead>
                    <TableHead className="text-white">Last Used</TableHead>
                    <TableHead className="text-right text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {keys.length === 0 && !loading && (
                    <TableRow className="border-border hover:bg-background">
                      <TableCell colSpan={6} className="text-center py-8 text-white/50">
                        No API keys found. Generate one to get started.
                      </TableCell>
                    </TableRow>
                  )}
                  {(Array.isArray(keys) ? keys : (keys?.data && Array.isArray(keys.data) ? keys.data : [])).map((key) => (
                    <TableRow key={key.id} className={`border-border hover:bg-background ${!key.isActive ? 'opacity-50' : ''}`}>
                      <TableCell className="font-medium text-white">{key.name}</TableCell>
                      <TableCell>
                        <code className="px-2 py-1 bg-black/40 rounded text-xs font-mono text-white/80">
                          {key.prefix}...
                        </code>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-white/20 text-white/80">
                          {key.scope}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-white/60">
                        {new Date(key.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-sm text-white/60">
                        {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : 'Never'}
                      </TableCell>
                      <TableCell className="text-right">
                        {key.isActive && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleRevoke(key.id)}
                            className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                          >
                            <Trash2 size={16} />
                          </Button>
                        )}
                        {!key.isActive && (
                          <Badge variant="outline" className="border-rose-500/30 text-rose-400">Revoked</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </MasterViewContainer>
    </div>
  );
}
