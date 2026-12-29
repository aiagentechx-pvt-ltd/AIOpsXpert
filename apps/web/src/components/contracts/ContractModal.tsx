import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AssetResponseDto } from '@aiopsxpert/api-contracts';
import { ContractAssetList } from '@/components/contracts/ContractAssetList';
import { ContractCreditFields } from '@/components/contracts/ContractCreditFields';
import { useAuth } from '@/context/AuthContext';
import { assetClient, procurementClient } from '@/lib/api';
import {
  findChangedLinks,
  listCoveredFirst,
  readCoveredAssets,
  saveLinks,
  toAssetLabel,
  type CoveredAssets,
  type LinkFailure,
} from '@/lib/contract-asset-links';
import { EMPTY_CREDIT_FORM, findCreditProblems, toCreditForm, toCreditTerms } from '@/lib/contract-credit-form';
import { LOADING_CHOICES, loadChoices, readRefusal, type Choices } from '@/lib/create-work-order-form';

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
  const { loading: signInLoading } = useAuth();
  const [credit, setCredit] = useState(EMPTY_CREDIT_FORM);
  const [assets, setAssets] = useState<Choices<AssetResponseDto>>(LOADING_CHOICES);
  const [covered, setCovered] = useState<CoveredAssets>(new Map());
  /** Set once this form has saved the contract, although an asset may still be missing. */
  const [savedContractId, setSavedContractId] = useState<string>();
  const [linkFailures, setLinkFailures] = useState<LinkFailure[]>([]);
  const [showProblems, setShowProblems] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const creditProblems = showProblems ? findCreditProblems(credit, formData.costPerPeriod) : [];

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
    setCredit(contractToEdit ? toCreditForm(contractToEdit) : EMPTY_CREDIT_FORM);
    setSavedContractId(undefined);
    setLinkFailures([]);
    setShowProblems(false);
    setError('');
  }, [contractToEdit, isOpen]);

  // The API client has no token until the sign-in is read, so an earlier request would be refused.
  useEffect(() => {
    if (!isOpen || signInLoading) return;
    setAssets(LOADING_CHOICES);
    setCovered(new Map());
    // The form can be opened for another contract before the answer comes.
    let isReplaced = false;
    void loadChoices(assetClient.listAssets()).then((loaded) => {
      if (isReplaced) return;
      const loadedCovered = readCoveredAssets(loaded.options, contractToEdit?.id);
      setAssets({ ...loaded, options: listCoveredFirst(loaded.options, loadedCovered) });
      setCovered(loadedCovered);
    });
    return () => {
      isReplaced = true;
    };
  }, [contractToEdit, isOpen, signInLoading]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  /** Saves the contract and gives its id. After a first save it changes that contract, so that a second try makes no second one. */
  const saveContract = async (): Promise<string> => {
    const contract = { ...formData, ...toCreditTerms(credit) };
    const existingId = savedContractId ?? contractToEdit?.id;
    if (existingId) {
      await procurementClient.updateContract(existingId, contract);
      setSavedContractId(existingId);
      return existingId;
    }
    const { data } = await procurementClient.createContract(contract);
    setSavedContractId(data.id);
    return data.id;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || assets.state === 'loading') return;
    setShowProblems(true);
    const [firstProblem] = findCreditProblems(credit, formData.costPerPeriod);
    if (firstProblem) return document.getElementById(firstProblem)?.focus();
    setLoading(true);
    setError('');
    setLinkFailures([]);

    try {
      const contractId = await saveContract();
      const links = findChangedLinks(assets.options, covered, contractId);
      const saved = await saveLinks(assets.options, links, (id, request) => assetClient.linkContract(id, request));
      setAssets({ ...assets, options: saved.assets });
      setLinkFailures(saved.failures);
      if (saved.failures.length > 0) {
        // A link can be saved although its answer was lost, so the next try starts from what the API holds.
        const reloaded = await loadChoices(assetClient.listAssets());
        if (reloaded.state === 'ready') setAssets({ ...reloaded, options: listCoveredFirst(reloaded.options, covered) });
        return;
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save contract');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Closing while a request runs would hide its answer.
   * After a partly failed save, `onSaved` waits until here, because it takes this form and its failures away.
   */
  const close = () => {
    if (loading) return;
    if (savedContractId) onSaved();
    onClose();
  };

  const saveLabel = contractToEdit || savedContractId ? 'Update Contract' : 'Create Contract';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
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

            <ContractCreditFields
              form={credit}
              currencyCode={formData.currencyCode}
              problems={creditProblems}
              onChange={(changed) => setCredit((current) => ({ ...current, ...changed }))}
            />
            <ContractAssetList
              assets={assets}
              contractId={savedContractId ?? contractToEdit?.id}
              covered={covered}
              onChange={setCovered}
            />
          </div>

          {linkFailures.length > 0 && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
            >
              <p>The contract is saved, but the change to these assets is not confirmed. Save again to try only these.</p>
              <ul className="mt-1 list-disc pl-5">
                {linkFailures.map(({ asset, error: failure }) => (
                  <li key={asset.id}>
                    {toAssetLabel(asset)}: {readRefusal(failure) ?? 'no confirmation came back'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={close}
              disabled={loading}
              className="text-muted-foreground hover:text-white"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading || assets.state === 'loading'} className="btn-premium">
              {loading ? 'Saving...' : saveLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
