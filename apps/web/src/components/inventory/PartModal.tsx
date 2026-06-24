import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { inventoryClient } from '@/lib/api';

interface PartModalProps {
  isOpen: boolean;
  onClose: () => void;
  partToEdit?: any;
  onSaved: () => void;
}

export const PartModal: React.FC<PartModalProps> = ({
  isOpen,
  onClose,
  partToEdit,
  onSaved,
}) => {
  const [formData, setFormData] = useState({
    name: '',
    partNumber: '',
    category: '',
    minStock: 0,
    currentStock: 0,
    unitCost: 0,
    unit: 'pcs',
    location: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (partToEdit) {
      setFormData({
        name: partToEdit.name || '',
        partNumber: partToEdit.partNumber || '',
        category: partToEdit.category || '',
        minStock: partToEdit.minStock || 0,
        currentStock: partToEdit.currentStock || 0,
        unitCost: partToEdit.unitCost || 0,
        unit: partToEdit.unit || 'pcs',
        location: partToEdit.location || ''
      });
    } else {
      setFormData({
        name: '',
        partNumber: '',
        category: '',
        minStock: 0,
        currentStock: 0,
        unitCost: 0,
        unit: 'pcs',
        location: ''
      });
    }
  }, [partToEdit, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (partToEdit) {
        await inventoryClient.updatePart(partToEdit.id, formData);
      } else {
        await inventoryClient.createPart(formData);
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save part');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="glass border-border sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground font-heading">
              {partToEdit ? 'Edit Part' : 'Add New Part'}
            </DialogTitle>
          </DialogHeader>

          {error && (
            <div className="bg-rose-500/10 text-rose-500 p-3 rounded-md text-sm my-4 border border-rose-500/20">
              {error}
            </div>
          )}

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Part Name <span className="text-rose-500">*</span></Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="partNumber">Part Number <span className="text-rose-500">*</span></Label>
                <Input
                  id="partNumber"
                  name="partNumber"
                  value={formData.partNumber}
                  onChange={handleChange}
                  required
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="currentStock">Current Stock <span className="text-rose-500">*</span></Label>
                <Input
                  id="currentStock"
                  name="currentStock"
                  type="number"
                  min="0"
                  value={formData.currentStock}
                  onChange={handleChange}
                  required
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="minStock">Min Stock <span className="text-rose-500">*</span></Label>
                <Input
                  id="minStock"
                  name="minStock"
                  type="number"
                  min="0"
                  value={formData.minStock}
                  onChange={handleChange}
                  required
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit">Unit</Label>
                <Input
                  id="unit"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="unitCost">Unit Cost ($)</Label>
              <Input
                id="unitCost"
                name="unitCost"
                type="number"
                min="0"
                step="0.01"
                value={formData.unitCost}
                onChange={handleChange}
                className="bg-background border-border text-foreground"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={loading}
              className="text-muted-foreground hover:text-white"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving...' : 'Save Part'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
