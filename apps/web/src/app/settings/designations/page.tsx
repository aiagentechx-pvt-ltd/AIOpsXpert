"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  Search, 
  Shield, 
  MoreVertical, 
  Edit2, 
  Trash2, 
  AlertCircle,
  Check
} from 'lucide-react';
import { workforceClient } from '@/lib/api';
import { RoleType, DesignationTier } from '@aiopsxpert/domain';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from '@/components/ui/label';

export default function DesignationsPage() {
  const [designations, setDesignations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDesignation, setEditingDesignation] = useState<any>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    tier: DesignationTier.Field,
    roleTypes: [] as RoleType[]
  });

  const fetchDesignations = async () => {
    try {
      setLoading(true);
      const data = await workforceClient.listDesignations();
      setDesignations(data);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDesignations();
  }, []);

  const handleSave = async () => {
    try {
      if (editingDesignation) {
        await workforceClient.updateDesignation(editingDesignation.id, formData);
      } else {
        await workforceClient.createDesignation(formData);
      }
      setIsModalOpen(false);
      setEditingDesignation(null);
      resetForm();
      fetchDesignations();
    } catch (error) {
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      tier: DesignationTier.Field,
      roleTypes: []
    });
  };

  const openEdit = (d: any) => {
    setEditingDesignation(d);
    setFormData({
      name: d.name,
      code: d.code,
      tier: d.tier,
      roleTypes: d.defaultRoleTypes || []
    });
    setIsModalOpen(true);
  };

  const toggleRoleType = (role: RoleType) => {
    setFormData(prev => ({
      ...prev,
      roleTypes: prev.roleTypes.includes(role)
        ? (Array.isArray(prev.roleTypes) ? prev.roleTypes : (prev.roleTypes?.data && Array.isArray(prev.roleTypes.data) ? prev.roleTypes.data : [])).filter(r => r !== role)
        : [...prev.roleTypes, role]
    }));
  };

  const filteredDesignations = (Array.isArray(designations) ? designations : (designations?.data && Array.isArray(designations.data) ? designations.data : [])).filter(d => 
    d.name.toLowerCase().includes(search.toLowerCase()) || 
    d.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white font-heading">Designations</h1>
          <p className="text-muted-foreground text-sm mt-1">Define job titles and default role-based permission sets.</p>
        </div>
        
        <Dialog open={isModalOpen} onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) {
            setEditingDesignation(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button className="btn-premium flex items-center gap-2">
              <Plus size={18} /> Add Designation
            </Button>
          </DialogTrigger>
          <DialogContent className="glass border-border sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="text-white">{editingDesignation ? 'Edit Designation' : 'New Designation'}</DialogTitle>
              <DialogDescription>
                Designations map to Role Types which control system-wide permissions.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-white">Name</Label>
                  <Input 
                    id="name" 
                    value={formData.name} 
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    placeholder="e.g. Senior Electrician" 
                    className="bg-background border-border text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code" className="text-white">Code</Label>
                  <Input 
                    id="code" 
                    value={formData.code} 
                    onChange={(e) => setFormData({...formData, code: e.target.value})}
                    placeholder="e.g. ELEC-SNR" 
                    className="bg-background border-border text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tier" className="text-white">Tier</Label>
                <Select 
                  value={formData.tier} 
                  onValueChange={(val: any) => setFormData({...formData, tier: val})}
                >
                  <SelectTrigger className="bg-background border-border text-white">
                    <SelectValue placeholder="Select Tier" />
                  </SelectTrigger>
                  <SelectContent className="glass border-border">
                    <SelectItem value={DesignationTier.Field}>Field</SelectItem>
                    <SelectItem value={DesignationTier.Senior}>Senior</SelectItem>
                    <SelectItem value={DesignationTier.Management}>Management</SelectItem>
                    <SelectItem value={DesignationTier.Support}>Support</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <Label className="text-white">Functional Role Types</Label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(RoleType).map((role) => (
                    <div 
                      key={role}
                      onClick={() => toggleRoleType(role)}
                      className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-all ${
                        formData.roleTypes.includes(role)
                          ? 'bg-primary/20 border-primary text-primary'
                          : 'bg-background border-border text-muted-foreground hover:border-white/20'
                      }`}
                    >
                      <span className="capitalize text-xs font-medium">{role}</span>
                      {formData.roleTypes.includes(role) && <Check size={14} />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button className="btn-premium" onClick={handleSave}>
                {editingDesignation ? 'Update' : 'Create'} Designation
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-3 glass p-2 rounded-xl border border-border">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <Input 
            placeholder="Search by name or code..." 
            className="pl-10 bg-transparent border-none focus-visible:ring-0 text-white"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array(6).fill(0).map((_, i) => (
            <Card key={i} className="glass border-border animate-pulse h-[160px]" />
          ))
        ) : filteredDesignations.length === 0 ? (
          <div className="col-span-full py-12 text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-background flex items-center justify-center text-muted-foreground">
              <Shield size={32} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">No Designations Found</h3>
              <p className="text-muted-foreground text-sm">Create your first job title to get started.</p>
            </div>
          </div>
        ) : (
          (Array.isArray(filteredDesignations) ? filteredDesignations : (filteredDesignations?.data && Array.isArray(filteredDesignations.data) ? filteredDesignations.data : [])).map((d) => (
            <Card key={d.id} className="glass border-border hover:border-border transition-all group overflow-hidden">
              <div className="h-1 bg-gradient-to-r from-primary to-blue-500 w-0 group-hover:w-full transition-all duration-500" />
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-white font-heading">{d.name}</h3>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] uppercase border-border text-muted-foreground">
                        {d.code}
                      </Badge>
                      <Badge className={`text-[10px] uppercase ${
                        d.tier === DesignationTier.Management ? 'bg-amber-500/20 text-amber-500 border-amber-500/20' :
                        d.tier === DesignationTier.Senior ? 'bg-indigo-500/20 text-indigo-500 border-indigo-500/20' :
                        'bg-slate-500/20 text-slate-400 border-slate-500/20'
                      }`}>
                        {d.tier}
                      </Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={() => openEdit(d)}>
                    <Edit2 size={16} />
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Role Types</div>
                  <div className="flex flex-wrap gap-1.5">
                    {d.defaultRoleTypes?.map((role: string) => (
                      <Badge key={role} className="bg-background hover:bg-white/10 border-border text-white text-[10px] capitalize font-normal">
                        {role}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
