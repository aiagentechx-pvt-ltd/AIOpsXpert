"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Plus, 
  Search, 
  Database, 
  Users, 
  Settings2,
  Award,
  CheckCircle2,
  AlertTriangle,
  History,
  MoreVertical
} from 'lucide-react';
import { workforceClient } from '@/lib/api';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';

export default function SkillsPage() {
  const [activeTab, setActiveTab] = useState('catalog');
  const [skills, setSkills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Catalog State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: 'technical' as any,
    isActive: true
  });

  const fetchSkills = async () => {
    try {
      setLoading(true);
      const data = await workforceClient.listSkills();
      setSkills(data);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSkills();
  }, []);

  const handleSaveSkill = async () => {
    try {
      await workforceClient.createSkill(formData);
      setIsModalOpen(false);
      setFormData({ name: '', code: '', category: 'technical', isActive: true });
      fetchSkills();
    } catch (error) {
    }
  };

  return (
    <div className="page-container space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white font-heading">Skills & Proficiency</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage competency catalog and map workforce skills to operational needs.</p>
      </div>

      <Tabs defaultValue="catalog" className="w-full" onValueChange={setActiveTab}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <TabsList className="glass border-border h-12 p-1">
            <TabsTrigger value="catalog" className="flex items-center gap-2 px-6 h-10 data-[state=active]:bg-primary">
              <Database size={16} /> Skill Catalog
            </TabsTrigger>
            <TabsTrigger value="matrix" className="flex items-center gap-2 px-6 h-10 data-[state=active]:bg-primary">
              <Users size={16} /> User Matrix
            </TabsTrigger>
            <TabsTrigger value="category" className="flex items-center gap-2 px-6 h-10 data-[state=active]:bg-primary">
              <Settings2 size={16} /> Category Mapping
            </TabsTrigger>
          </TabsList>

          {activeTab === 'catalog' && (
            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
              <DialogTrigger asChild>
                <Button className="btn-premium flex items-center gap-2">
                  <Plus size={18} /> Add Skill
                </Button>
              </DialogTrigger>
              <DialogContent className="glass border-border">
                <DialogHeader>
                  <DialogTitle className="text-white">New Skill Catalog Item</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-white">Name</Label>
                      <Input 
                        value={formData.name}
                        onChange={e => setFormData({...formData, name: e.target.value})}
                        placeholder="e.g. Arc Welding" 
                        className="bg-background border-border text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white">Code</Label>
                      <Input 
                        value={formData.code}
                        onChange={e => setFormData({...formData, code: e.target.value})}
                        placeholder="e.g. SK-WELD" 
                        className="bg-background border-border text-white"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-white">Category</Label>
                    <select 
                      className="w-full h-10 px-3 rounded-md bg-background border border-border text-white text-sm"
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value})}
                    >
                      <option value="technical">Technical</option>
                      <option value="safety">Safety</option>
                      <option value="certification">Certification</option>
                      <option value="general">General</option>
                    </select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                  <Button className="btn-premium" onClick={handleSaveSkill}>Create Skill</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <TabsContent value="catalog" className="space-y-6">
          <Card className="glass border-border overflow-hidden">
            <CardHeader className="border-b border-border bg-white/2">
              <div className="flex items-center gap-3">
                <Search className="text-muted-foreground" size={20} />
                <Input 
                  placeholder="Search skills by name or code..." 
                  className="bg-transparent border-none focus-visible:ring-0 text-white"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-background text-[10px] uppercase tracking-wider font-bold text-muted-foreground border-b border-border">
                    <tr>
                      <th className="px-6 py-4">Skill Name</th>
                      <th className="px-6 py-4">Code</th>
                      <th className="px-6 py-4">Category</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {loading ? (
                      Array(5).fill(0).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="px-6 py-4"><div className="h-4 w-32 bg-background rounded" /></td>
                          <td className="px-6 py-4"><div className="h-4 w-16 bg-background rounded" /></td>
                          <td className="px-6 py-4"><div className="h-4 w-20 bg-background rounded" /></td>
                          <td className="px-6 py-4"><div className="h-4 w-12 bg-background rounded" /></td>
                          <td className="px-6 py-4 text-right"><div className="h-4 w-8 bg-background rounded ml-auto" /></td>
                        </tr>
                      ))
                    ) : skills.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">No skills found in catalog.</td>
                      </tr>
                    ) : (
                      (Array.isArray(skills) ? skills : (skills?.data && Array.isArray(skills.data) ? skills.data : [])).map((skill) => (
                        <tr key={skill.id} className="hover:bg-white/2 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded bg-indigo-500/10 text-indigo-400">
                                <Award size={16} />
                              </div>
                              <span className="text-white font-medium">{skill.name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-mono text-xs text-muted-foreground">{skill.code}</td>
                          <td className="px-6 py-4">
                            <Badge variant="outline" className="text-[10px] uppercase border-border text-muted-foreground">
                              {skill.category}
                            </Badge>
                          </td>
                          <td className="px-6 py-4">
                            <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/10 text-[10px] uppercase">
                              Active
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-white">
                              <MoreVertical size={16} />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="matrix">
          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-white">Workforce Proficiency Matrix</CardTitle>
              <CardDescription className="text-muted-foreground">
                Visualizing skill levels across your team. (1 = Novice, 5 = Expert)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="py-12 text-center space-y-4">
                <div className="mx-auto w-16 h-16 rounded-full bg-background flex items-center justify-center text-muted-foreground">
                  <Users size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Interactive Matrix Coming Soon</h3>
                  <p className="text-muted-foreground text-sm max-w-md mx-auto">
                    The real-time heatmap requires active user assignment data. 
                    Assign skills to your workers to see the matrix populated.
                  </p>
                </div>
                <Button variant="outline" className="border-border text-white hover:bg-background">
                  Assign Skills Now
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="category">
          <Card className="glass border-border">
            <CardHeader>
              <CardTitle className="text-white">Asset Category Mapping</CardTitle>
              <CardDescription className="text-muted-foreground">
                Define mandatory skills and minimum proficiency levels required per asset category.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="py-12 text-center space-y-4">
                <div className="mx-auto w-16 h-16 rounded-full bg-background flex items-center justify-center text-muted-foreground">
                  <Settings2 size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Mapping Configuration</h3>
                  <p className="text-muted-foreground text-sm max-w-md mx-auto">
                    Select an asset category to begin defining its maintenance skill requirements.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
