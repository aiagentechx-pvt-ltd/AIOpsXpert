import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { procurementClient } from '@/lib/api';

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  contractToEdit?: any;
  onSaved: () => void;
}

const CONTRACT_TYPES = [
  { value: 'warranty', label: 'Warranty' },
  { value: 'amc', label: 'AMC' },
  { value: 'extended_warranty', label: 'Extended Warranty' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'rental_service', label: 'Rental Service' },
];

const COVERAGE_TYPES = [
  { value: 'full', label: 'Full Coverage' },
  { value: 'parts_only', label: 'Parts Only' },
  { value: 'labor_only', label: 'Labor Only' },
  { value: 'parts_and_labor', label: 'Parts & Labor' },
];

const COST_PERIODS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'annually', label: 'Annually' },
];

export const ContractModal: React.FC<ContractModalProps> = ({ isOpen, onClose, contractToEdit, onSaved }) => {
  const [formData, setFormData] = useState({
    contractNumber: '',
    contractType: 'amc',
    vendorId: '',
    coverageType: 'full',
    startDate: '',
    endDate: '',
    costPerPeriod: 0,
    costPeriod: 'annually',
    currencyCode: 'USD',
    responseSlaMinutes: 240,
    resolutionSlaMinutes: 1440,
    autoRenew: false,
    renewalReminderDays: 30,
    termsDocumentUrl: '',
    isActive: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (contractToEdit) {
      setFormData({
        contractNumber: contractToEdit.contractNumber || '',
        contractType: contractToEdit.contractType || 'amc',
        vendorId: contractToEdit.vendorId || '',
        coverageType: contractToEdit.coverageType || 'full',
        startDate: contractToEdit.startDate ? new Date(contractToEdit.startDate).toISOString().split('T')[0] : '',
        endDate: contractToEdit.endDate ? new Date(contractToEdit.endDate).toISOString().split('T')[0] : '',
        costPerPeriod: contractToEdit.costPerPeriod || 0,
        costPeriod: contractToEdit.costPeriod || 'annually',
        currencyCode: contractToEdit.currencyCode || 'USD',
        responseSlaMinutes: contractToEdit.responseSlaMinutes || 240,
        resolutionSlaMinutes: contractToEdit.resolutionSlaMinutes || 1440,
        autoRenew: contractToEdit.autoRenew ?? false,
        renewalReminderDays: contractToEdit.renewalReminderDays || 30,
        termsDocumentUrl: contractToEdit.termsDocumentUrl || '',
        isActive: contractToEdit.isActive ?? true,
      });
    } else {
      setFormData({
        contractNumber: '',
        contractType: 'amc',
        vendorId: '',
        coverageType: 'full',
        startDate: '',
        endDate: '',
        costPerPeriod: 0,
        costPeriod: 'annually',
        currencyCode: 'USD',
        responseSlaMinutes: 240,
        resolutionSlaMinutes: 1440,
        autoRenew: false,
        renewalReminderDays: 30,
        termsDocumentUrl: '',
        isActive: true,
      });
    }
  }, [contractToEdit, isOpen]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (contractToEdit) {
        await procurementClient.updateContract(contractToEdit.id, formData);
      } else {
        await procurementClient.createContract(formData);
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save contract');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="glass border-border sm:max-w-[600px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-foreground font-heading">
              {contractToEdit ? 'Edit Contract' : 'Create New Contract'}
            </DialogTitle>
          </DialogHeader>

          {error && (
            <div className="bg-rose-500/10 text-rose-500 p-3 rounded-md text-sm my-4 border border-rose-500/20">{error}</div>
          )}

          <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto pr-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contractNumber">
                  Contract Number <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="contractNumber"
                  name="contractNumber"
                  value={formData.contractNumber}
                  onChange={handleChange}
                  required
                  placeholder="CTR-2026-001"
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contractType">
                  Contract Type <span className="text-rose-500">*</span>
                </Label>
                <select
                  id="contractType"
                  name="contractType"
                  value={formData.contractType}
                  onChange={handleChange}
                  className="w-full h-10 px-3 rounded-md bg-background border border-border text-foreground text-sm"
                >
                  {CONTRACT_TYPES.map((t) => (
                    <option key={t.value} value={t.value} className="bg-zinc-900">
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="coverageType">Coverage Type</Label>
                <select
                  id="coverageType"
                  name="coverageType"
                  value={formData.coverageType}
                  onChange={handleChange}
                  className="w-full h-10 px-3 rounded-md bg-background border border-border text-foreground text-sm"
                >
                  {COVERAGE_TYPES.map((t) => (
                    <option key={t.value} value={t.value} className="bg-zinc-900">
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendorId">Vendor ID</Label>
                <Input
                  id="vendorId"
                  name="vendorId"
                  value={formData.vendorId}
                  onChange={handleChange}
                  placeholder="Select or enter vendor"
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">
                  Start Date <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="startDate"
                  name="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={handleChange}
                  required
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">
                  End Date <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="endDate"
                  name="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={handleChange}
                  required
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="costPerPeriod">Cost Per Period</Label>
                <Input
                  id="costPerPeriod"
                  name="costPerPeriod"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.costPerPeriod}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="costPeriod">Billing Period</Label>
                <select
                  id="costPeriod"
                  name="costPeriod"
                  value={formData.costPeriod}
                  onChange={handleChange}
                  className="w-full h-10 px-3 rounded-md bg-background border border-border text-foreground text-sm"
                >
                  {COST_PERIODS.map((t) => (
                    <option key={t.value} value={t.value} className="bg-zinc-900">
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="currencyCode">Currency</Label>
                <Input
                  id="currencyCode"
                  name="currencyCode"
                  value={formData.currencyCode}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="responseSlaMinutes">Response SLA (min)</Label>
                <Input
                  id="responseSlaMinutes"
                  name="responseSlaMinutes"
                  type="number"
                  min="0"
                  value={formData.responseSlaMinutes}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="resolutionSlaMinutes">Resolution SLA (min)</Label>
                <Input
                  id="resolutionSlaMinutes"
                  name="resolutionSlaMinutes"
                  type="number"
                  min="0"
                  value={formData.resolutionSlaMinutes}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3 bg-background p-3 rounded-lg border border-border">
                <input
                  id="autoRenew"
                  name="autoRenew"
                  type="checkbox"
                  checked={formData.autoRenew}
                  onChange={handleChange}
                  className="w-4 h-4 rounded bg-white/10 border-white/20 accent-primary"
                />
                <Label htmlFor="autoRenew" className="cursor-pointer">
                  Auto-Renew
                </Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="renewalReminderDays">Renewal Reminder (days)</Label>
                <Input
                  id="renewalReminderDays"
                  name="renewalReminderDays"
                  type="number"
                  min="0"
                  value={formData.renewalReminderDays}
                  onChange={handleChange}
                  className="bg-background border-border text-foreground"
                />
              </div>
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
            <Button type="submit" disabled={loading} className="btn-premium">
              {loading ? 'Saving...' : contractToEdit ? 'Update Contract' : 'Create Contract'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
