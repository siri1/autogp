"use client";

import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Wrench,
  Search,
  Download,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Clock,
  Car,
  User,
  CheckCircle2,
  Droplets,
  ShieldCheck,
  PackageCheck,
  ClipboardCheck,
  Plus,
  Trash2,
  Package,
  AlertCircle,
} from 'lucide-react';
import { quickExcelExport } from '@/lib/advanced-excel-export';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import type { MaintenancePack } from '@/lib/maintenance-packs';
import type { Part } from '@/components/PartsInventory';
import {
  type Job, type QuotationItem,
  generateJobNumber, calculateQuotationTotals,
} from '@/lib/quotation-invoice';
import LabourPickerDialog from '@/components/LabourPickerDialog';
import PartsPickerDialog from '@/components/PartsPickerDialog';
import ServiceCompletionReview from '@/components/ServiceCompletionReview';
import JobClosureVerificationModal from '@/components/JobClosureVerificationModal';
import JobCompletionDialog from '@/components/JobCompletionDialog';
import { generateSafeId } from '@/lib/id-utils';

// ── Types ──────────────────────────────────────────────────────────────────

export type ServiceStage =
  | 'waiting-for-walkaround'
  | 'waiting-for-approval'
  | 'on-bay'
  | 'diagnosis'
  | 'service-completion-review'
  | 'quality-control'
  | 'washing'
  | 'waiting-for-collection'
  | 'completed';

export interface VehicleInService {
  id: number;
  jobNumber: string;
  plate: string;
  make: string;
  model: string;
  year: number;
  ownerName: string;
  ownerPhone: string;
  technicianName: string;
  bayNumber?: number;
  serviceType: string;
  stage: ServiceStage;
  entryDate: string;   // ISO date
  entryTime: string;   // HH:MM
  estimatedCompletion: string; // ISO date
  notes?: string;
  pendingJobItems?: QuotationItem[];
  bookedDate?: string;
  appointmentId?: number;
  inspectionId?: number;
}

// ── Stage config ───────────────────────────────────────────────────────────

const STAGE_DEFS: { value: ServiceStage; color: string; bg: string; Icon: any }[] = [
  { value: 'waiting-for-walkaround',color: 'text-slate-700',  bg: 'bg-slate-100',  Icon: ClipboardCheck },
  { value: 'waiting-for-approval',  color: 'text-yellow-700', bg: 'bg-yellow-100', Icon: ClipboardCheck },
  { value: 'on-bay',                color: 'text-blue-700',   bg: 'bg-blue-100',   Icon: Wrench },
  { value: 'diagnosis',             color: 'text-amber-700',  bg: 'bg-amber-100',  Icon: Search },
  { value: 'service-completion-review', color: 'text-orange-700', bg: 'bg-orange-100', Icon: ShieldCheck },
  { value: 'quality-control',       color: 'text-purple-700', bg: 'bg-purple-100', Icon: ShieldCheck },
  { value: 'washing',               color: 'text-cyan-700',   bg: 'bg-cyan-100',   Icon: Droplets },
  { value: 'waiting-for-collection',color: 'text-green-700',  bg: 'bg-green-100',  Icon: PackageCheck },
  { value: 'completed',             color: 'text-emerald-700', bg: 'bg-emerald-100', Icon: CheckCircle2 },
];

const stageDefMap = Object.fromEntries(STAGE_DEFS.map(s => [s.value, s])) as Record<ServiceStage, typeof STAGE_DEFS[0]>;

// ── Sample data ────────────────────────────────────────────────────────────

export const SAMPLE_IN_SERVICE: VehicleInService[] = [
  {
    id: 1, jobNumber: 'JOB-202603-0001',
    plate: 'LD-12-34-AB', make: 'Toyota', model: 'Hilux', year: 2020,
    ownerName: 'João Silva', ownerPhone: '+244 923 456 789',
    technicianName: 'Mike Rodriguez', bayNumber: 1,
    serviceType: 'Full Service', stage: 'on-bay',
    entryDate: '2026-03-21', entryTime: '08:00', estimatedCompletion: '2026-03-21',
  },
  {
    id: 2, jobNumber: 'JOB-202603-0002',
    plate: 'LD-56-78-CD', make: 'Mercedes-Benz', model: 'E220d', year: 2022,
    ownerName: 'Maria Santos', ownerPhone: '+244 912 345 678',
    technicianName: 'Carlos Neto', bayNumber: 2,
    serviceType: 'Electrical Fault', stage: 'diagnosis',
    entryDate: '2026-03-21', entryTime: '09:30', estimatedCompletion: '2026-03-22',
    notes: 'Intermittent starting issue',
  },
  {
    id: 3, jobNumber: 'JOB-202603-0003',
    plate: 'BG-22-11-XZ', make: 'Toyota', model: 'Land Cruiser', year: 2019,
    ownerName: 'Carlos Mendes', ownerPhone: '+244 934 567 890',
    technicianName: 'Ana Ferreira', bayNumber: 3,
    serviceType: 'Brake Overhaul', stage: 'quality-control',
    entryDate: '2026-03-20', entryTime: '14:00', estimatedCompletion: '2026-03-21',
  },
  {
    id: 4, jobNumber: 'JOB-202603-0004',
    plate: 'LN-99-44-PQ', make: 'Ford', model: 'Ranger', year: 2021,
    ownerName: 'Ana Rodrigues', ownerPhone: '+244 945 678 901',
    technicianName: 'Pedro Lima', bayNumber: undefined,
    serviceType: 'Oil & Filter Change', stage: 'washing',
    entryDate: '2026-03-21', entryTime: '07:30', estimatedCompletion: '2026-03-21',
  },
  {
    id: 5, jobNumber: 'JOB-202603-0005',
    plate: 'LD-77-33-MN', make: 'Mitsubishi', model: 'Pajero', year: 2018,
    ownerName: 'Pedro Ferreira', ownerPhone: '+244 956 789 012',
    technicianName: 'Mike Rodriguez', bayNumber: undefined,
    serviceType: 'Suspension Repair', stage: 'waiting-for-collection',
    entryDate: '2026-03-20', entryTime: '10:00', estimatedCompletion: '2026-03-21',
    notes: 'Customer notified via SMS',
  },
  {
    id: 6, jobNumber: 'JOB-202603-0006',
    plate: 'LN-44-88-RS', make: 'BMW', model: 'X5', year: 2023,
    ownerName: 'Beatriz Costa', ownerPhone: '+244 967 890 123',
    technicianName: 'Carlos Neto', bayNumber: 4,
    serviceType: 'Engine Diagnostics', stage: 'diagnosis',
    entryDate: '2026-03-21', entryTime: '11:00', estimatedCompletion: '2026-03-22',
    notes: 'Check engine light — awaiting diagnostic report',
  },
  {
    id: 7, jobNumber: 'JOB-202603-0007',
    plate: 'LD-05-91-TU', make: 'Nissan', model: 'Patrol', year: 2020,
    ownerName: 'António Lopes', ownerPhone: '+244 923 111 222',
    technicianName: 'Ana Ferreira', bayNumber: 5,
    serviceType: 'Gearbox Service', stage: 'on-bay',
    entryDate: '2026-03-21', entryTime: '08:45', estimatedCompletion: '2026-03-23',
  },
  {
    id: 8, jobNumber: 'JOB-202603-0008',
    plate: 'HU-33-22-VW', make: 'Hyundai', model: 'Santa Fe', year: 2021,
    ownerName: 'Sofia Gonçalves', ownerPhone: '+244 934 222 333',
    technicianName: 'Pedro Lima', bayNumber: undefined,
    serviceType: 'Air Conditioning', stage: 'waiting-for-collection',
    entryDate: '2026-03-20', entryTime: '16:00', estimatedCompletion: '2026-03-21',
  },
];

// ── Sort helpers ───────────────────────────────────────────────────────────

type SortKey = 'plate' | 'make' | 'ownerName' | 'technicianName' | 'stage' | 'entryDate' | 'estimatedCompletion';
type SortDir = 'asc' | 'desc';

// ── Stage label helper (must be called inside component) ───────────────────

function useStageLabel(stage: ServiceStage) {
  const { t } = useLanguage();
  const labels: Record<ServiceStage, string> = {
    'waiting-for-walkaround': t.visWaitingWalkaround,
    'waiting-for-approval': t.visWaitingApproval,
    'on-bay': t.visOnBay,
    'diagnosis': t.visDiagnosis,
    'service-completion-review': 'Service Review',
    'quality-control': t.visQualityControl,
    'washing': t.visWashing,
    'waiting-for-collection': t.visWaitingCollection,
    'completed': 'Completed',
  };
  return labels[stage];
}

// ── Stage badge ────────────────────────────────────────────────────────────

function StageBadge({ stage }: { stage: ServiceStage | string | undefined | null }) {
  const cfg = stage ? stageDefMap[stage as ServiceStage] : null;
  const stageLabel = useStageLabel(stage as ServiceStage);
  const label = stage ? stageLabel : 'Unknown';
  if (!cfg) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
        {label || 'Unknown Stage'}
      </span>
    );
  }
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.color}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

// ── Stage selector dropdown ────────────────────────────────────────────────

function StageSelect({ value, onChange }: { value: ServiceStage; onChange: (s: ServiceStage) => void }) {
  const { t } = useLanguage();
  const stageOptions: { value: ServiceStage; label: string }[] = [
    { value: 'waiting-for-walkaround', label: t.visWaitingWalkaround },
    { value: 'waiting-for-approval', label: t.visWaitingApproval },
    { value: 'on-bay', label: t.visOnBay },
    { value: 'diagnosis', label: t.visDiagnosis },
    { value: 'quality-control', label: t.visQualityControl },
    { value: 'washing', label: t.visWashing },
    { value: 'waiting-for-collection', label: t.visWaitingCollection },
    { value: 'completed', label: 'Completed' },
  ];
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value as ServiceStage)}
      className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-orange-400 cursor-pointer"
    >
      {stageOptions.map(s => (
        <option key={s.value} value={s.value}>{s.label}</option>
      ))}
    </select>
  );
}

// ── Overdue indicator ──────────────────────────────────────────────────────

function isOverdue(estimated: string) {
  return new Date(estimated) < new Date(new Date().toDateString());
}

// ── Component ──────────────────────────────────────────────────────────────

interface VehiclesInServiceProps {
  vehicles?: VehicleInService[];
  onVehiclesChange?: (v: VehicleInService[]) => void;
  maintenancePacks?: MaintenancePack[];
  parts?: Part[];
  jobs?: Job[];
  onJobCreated?: (job: Job) => void;
  onJobCompleted?: (job: any) => void;
  existingJobsCount?: number;
}

export default function VehiclesInService({
  vehicles: externalVehicles,
  onVehiclesChange,
  maintenancePacks = [],
  parts = [],
  jobs = [],
  onJobCompleted,
  onJobCreated,
  existingJobsCount = 0,
}: VehiclesInServiceProps = {}) {
  const { t } = useLanguage();
  const [internalRecords, setInternalRecords] = useState<VehicleInService[]>(SAMPLE_IN_SERVICE);
  const records = externalVehicles ?? internalRecords;
  const setRecords = (updater: (prev: VehicleInService[]) => VehicleInService[]) => {
    const next = updater(records);
    if (!externalVehicles) setInternalRecords(next);
    onVehiclesChange?.(next);
  };
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<ServiceStage | 'all'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('entryDate');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');

  // Job card dialog for waiting-for-approval vehicles
  const [showApprovalJobDialog, setShowApprovalJobDialog] = useState(false);
  const [approvalVehicle, setApprovalVehicle] = useState<VehicleInService | null>(null);
  const [approvalJobItems, setApprovalJobItems] = useState<QuotationItem[]>([]);
  const [showApprovalPartsPicker, setShowApprovalPartsPicker] = useState(false);
  const [showApprovalLabourPicker, setShowApprovalLabourPicker] = useState(false);

  // Service completion review dialog
  const [showCompletionReview, setShowCompletionReview] = useState(false);
  const [reviewVehicle, setReviewVehicle] = useState<VehicleInService | null>(null);

  // Job completion dialog - allows adding items, discounts before final completion
  const [showJobCompletionDialog, setShowJobCompletionDialog] = useState(false);
  const [completionVehicle, setCompletionVehicle] = useState<VehicleInService | null>(null);
  const [completionJob, setCompletionJob] = useState<Job | null>(null);

  // Job closure modal - shows items before final completion
  const [showJobClosureModal, setShowJobClosureModal] = useState(false);
  const [closingVehicle, setClosingVehicle] = useState<VehicleInService | null>(null);
  const [closureCheckResults, setClosureCheckResults] = useState<any | null>(null);
  const [closureCheckLoading, setClosureCheckLoading] = useState(false);

  const handleStageChange = (id: number, stage: ServiceStage) => {
    const vehicle = records.find(r => r.id === id);

    // If moving to service completion review, open the job completion dialog
    if (stage === 'service-completion-review' && vehicle) {
      // Create a job object from vehicle details
      const job: Job = {
        id: generateSafeId(),
        jobNumber: vehicle.jobNumber,
        customerId: 0,
        customerName: vehicle.ownerName,
        vehicleMake: vehicle.make,
        vehicleModel: vehicle.model,
        vehicleYear: vehicle.year,
        vehiclePlate: vehicle.plate,
        startDate: vehicle.entryDate,
        estimatedCompletionDate: vehicle.estimatedCompletion,
        status: 'in-progress',
        assignedTechnicianName: vehicle.technicianName,
        items: vehicle.pendingJobItems || [],
        subtotal: 0,
        vatAmount: 0,
        total: 0,
        notes: vehicle.notes,
      };

      setCompletionVehicle(vehicle);
      setCompletionJob(job);
      setShowJobCompletionDialog(true);
      return; // Don't update stage yet, wait for completion
    }

    // If moving to final collection stage: complete the job and remove from in-service in one transaction
    if (stage === 'waiting-for-collection' && vehicle) {
      handleCollectionTransition(vehicle);
      return; // Don't fall through to standard stage update
    }

    // Standard stage update for all other transitions
    setRecords(prev => prev.map(r => r.id === id ? { ...r, stage } : r));
  };

  // Handle job completion from the completion dialog
  const handleJobCompletion = (updatedJob: Job) => {
    if (!completionVehicle) return;

    // Close the dialog
    setShowJobCompletionDialog(false);

    // Remove vehicle from in-service (job is closed and ready for invoicing)
    setRecords(prev =>
      prev.filter(r => r.id !== completionVehicle.id)
    );

    // Show success message with next steps
    alert(
      `✓ Job Completed & Closed\n\n` +
      `Job: ${updatedJob.jobNumber}\n` +
      `Customer: ${updatedJob.customerName}\n` +
      `Vehicle: ${updatedJob.vehiclePlate}\n` +
      `Total: ${updatedJob.total.toLocaleString('pt-AO', { style: 'currency', currency: 'AOA' })}\n\n` +
      `✓ Next Step: Create Invoice from Job\n` +
      `Vehicle removed from In Service`
    );

    // Clear state
    setCompletionVehicle(null);
    setCompletionJob(null);
  };

  // Single, atomic handler for the "waiting for collection" transition
  const handleCollectionTransition = async (vehicle: VehicleInService) => {
    // Run pre-close validation
    setClosureCheckLoading(true);
    try {
      const checkResponse = await fetch(`/api/jobs/${vehicle.jobNumber}/closure-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobNumber: vehicle.jobNumber })
      });

      const results = await checkResponse.json();
      setClosureCheckResults(results);

      if (!checkResponse.ok || (results.blockers && results.blockers.length > 0)) {
        const blockerList = results.blockers?.length > 0
          ? results.blockers.map((b: string) => `• ${b}`).join('\n')
          : `• ${results.error || `HTTP ${checkResponse.status}: ${checkResponse.statusText}`}`;
        alert(`Cannot finalize job at this time:\n\n${blockerList}\n\nPlease resolve these issues before attempting closure.`);
        setClosureCheckLoading(false);
        return;
      }

      // If there are warnings, show them but allow user to proceed
      if (results.warnings && results.warnings.length > 0) {
        const proceed = confirm(
          `Warnings before closure:\n\n${results.warnings.map((w: string) => `• ${w}`).join('\n')}\n\nDo you want to continue?`
        );
        if (!proceed) {
          setClosureCheckLoading(false);
          return;
        }
      }

      // Open the closure modal to review items before final completion
      setClosingVehicle(vehicle);
      setShowJobClosureModal(true);
    } catch (err) {
      console.error('Closure check error:', err);
      alert(`Failed to validate job closure: ${err instanceof Error ? err.message : 'Unknown error'}\n\nCheck browser console for details.`);
    } finally {
      setClosureCheckLoading(false);
    }
  };

  // Confirm job completion after reviewing items
  const handleConfirmJobClosure = async () => {
    if (!closingVehicle) return;

    const vehicle = closingVehicle;
    const matchingJob = jobs.find(j => j.jobNumber === vehicle.jobNumber);

    try {
      // Check for blockers one more time before closing
      if (closureCheckResults?.blockers?.length > 0) {
        alert(`Cannot close job due to:\n\n${closureCheckResults.blockers.map((b: string) => `• ${b}`).join('\n')}`);
        return;
      }

      // Calculate totals from pending items
      const items = vehicle.pendingJobItems || [];
      const subtotal = items.reduce((s: number, i: any) => s + (i.total || 0), 0);
      const vatAmount = Math.round(subtotal * 0.14 * 100) / 100;
      const total = subtotal + vatAmount;

      console.log('Job closure request:', {
        jobNumber: vehicle.jobNumber,
        jobId: matchingJob?.id,
        itemsCount: items.length,
        total,
        customerName: vehicle.ownerName
      });

      // 1. Persist job completion to database with full vehicle data
      // API will upsert job and auto-create invoice in a transaction
      const response = await fetch(
        `/api/jobs/${matchingJob?.id || 'new'}/status`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'completed',
            jobNumber: vehicle.jobNumber,
            customerName: vehicle.ownerName,
            customerPhone: vehicle.ownerPhone,
            vehicleMake: vehicle.make,
            vehicleModel: vehicle.model,
            vehiclePlate: vehicle.plate,
            serviceType: vehicle.serviceType,
            technicianName: vehicle.technicianName,
            items,
            subtotal,
            vatAmount,
            total,
          }),
        }
      );

      console.log('Job closure response status:', response.status);

      if (!response.ok) {
        const error = await response.json();
        const errorMsg = error.error || `HTTP ${response.status}: ${response.statusText}`;
        console.error('Job closure error response:', error);
        throw new Error(errorMsg);
      }

      const data = await response.json();
      console.log('Job closure success:', data);

      // 2. Build completion data for local state (matchingJob is optional)
      const completionData = buildCompletionData(vehicle, matchingJob || undefined);

      // 3. Update local state - transition to completed stage instead of removing
      setRecords(prev => prev.map(r =>
        r.id === vehicle.id
          ? { ...r, stage: 'completed' }
          : r
      ));

      // 4. Notify parent with completion data including invoice info
      onJobCompleted?.({
        ...completionData,
        invoice: data.invoice,
        invoiceCreated: data.isNew,
      });

      alert(`✓ Ordem de trabalho ${vehicle.jobNumber} encerrada com sucesso!\nFatura: ${data.invoice?.invoiceNumber}`);
    } catch (err) {
      console.error('Error completing job:', err);
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      alert(`Erro ao encerrar a ordem de trabalho:\n\n${errorMsg}\n\nVerifique os registos da browser console para mais detalhes.`);
    } finally {
      // Clear state after completion (success or failure)
      setShowJobClosureModal(false);
      setClosingVehicle(null);
      setClosureCheckResults(null);
    }
  };

  // Pure function: Build completion data without side effects
  const buildCompletionData = (vehicle: VehicleInService, matchingJob?: Job) => {
    let totalFrtHours = 0;
    let totalActualHours = 0;

    if (matchingJob && Array.isArray(matchingJob.items)) {
      matchingJob.items.forEach(item => {
        if (item.isLabor) {
          if (item.frtHours) totalFrtHours += item.frtHours;
          if (item.actualHours) totalActualHours += item.actualHours;
          if (item.estimatedHours && !item.frtHours) totalFrtHours += item.estimatedHours;
          if (!item.actualHours && item.estimatedHours) totalActualHours += item.estimatedHours;
        }
      });
    }

    return {
      id: vehicle.id,
      jobNumber: vehicle.jobNumber,
      vehiclePlate: vehicle.plate,
      vehicleMake: vehicle.make,
      vehicleModel: vehicle.model,
      ownerName: vehicle.ownerName,
      ownerPhone: vehicle.ownerPhone,
      technicianName: matchingJob?.assignedTechnicianName || vehicle.technicianName,
      serviceType: vehicle.serviceType,
      dateStarted: vehicle.entryDate,
      dateCompleted: matchingJob?.actualCompletionDate || new Date().toISOString().split('T')[0],
      hoursWorked: totalActualHours || 3.5,
      frtHours: totalFrtHours || 4.0,
      invoiceNumber: `INV-${vehicle.jobNumber.replace('JOB-', '')}`,
      invoiceTotal: matchingJob?.total || 1956.81,
      paymentStatus: matchingJob?.status === 'invoiced' ? 'pending' : ('pending' as const),
      notes: matchingJob?.notes || vehicle.notes,
    };
  };

  const handleCompletionReviewApprove = (notes: string) => {
    if (!reviewVehicle) return;
    // Approve - move to quality control
    setRecords(prev => prev.map(r =>
      r.id === reviewVehicle.id
        ? { ...r, stage: 'quality-control', notes: notes || r.notes }
        : r
    ));
    setShowCompletionReview(false);
    setReviewVehicle(null);
  };

  const handleCompletionReviewRework = (notes: string) => {
    if (!reviewVehicle) return;
    // Rework - move back to on-bay
    setRecords(prev => prev.map(r =>
      r.id === reviewVehicle.id
        ? { ...r, stage: 'on-bay', notes: notes || r.notes }
        : r
    ));
    setShowCompletionReview(false);
    setReviewVehicle(null);
  };

  const fmtAOA = (n: number) => {
    try {
      return n.toLocaleString('pt-AO', { minimumFractionDigits: 0 }) + ' AOA';
    } catch {
      return n.toLocaleString('en-US', { minimumFractionDigits: 0 }) + ' AOA';
    }
  };

  const openApprovalJobCard = (vehicle: VehicleInService) => {
    setApprovalVehicle(vehicle);
    setApprovalJobItems(vehicle.pendingJobItems ? [...vehicle.pendingJobItems] : []);
    setShowApprovalJobDialog(true);
  };

  const saveApprovalJobCard = () => {
    if (!approvalVehicle || !onJobCreated) return;
    const { subtotal, vatAmount, total } = calculateQuotationTotals(approvalJobItems, 0.14);
    const today = new Date().toISOString().split('T')[0];
    const job: Job = {
      id: generateSafeId(),
      jobNumber: approvalVehicle.jobNumber, // Use vehicle's existing job number
      customerId: generateSafeId(),
      customerName: approvalVehicle.ownerName,
      vehicleMake: approvalVehicle.make,
      vehicleModel: approvalVehicle.model,
      vehicleYear: approvalVehicle.year,
      vehiclePlate: approvalVehicle.plate,
      startDate: today,
      estimatedCompletionDate: approvalVehicle.estimatedCompletion,
      status: 'in-progress',
      assignedTechnicianName: approvalVehicle.technicianName,
      items: approvalJobItems,
      subtotal,
      vatAmount,
      total,
      notes: approvalVehicle.notes,
    };
    onJobCreated(job);
    // Move vehicle to on-bay
    setRecords(prev => prev.map(r =>
      r.id === approvalVehicle.id
        ? { ...r, stage: 'on-bay', pendingJobItems: undefined }
        : r
    ));
    setShowApprovalJobDialog(false);
    setApprovalVehicle(null);
    setApprovalJobItems([]);
  };

  const filtered = records.filter(r => {
    const q = search.toLowerCase();
    const matchesSearch =
      (r.plate ?? '').toLowerCase().includes(q) ||
      (r.make ?? '').toLowerCase().includes(q) ||
      (r.model ?? '').toLowerCase().includes(q) ||
      (r.ownerName ?? '').toLowerCase().includes(q) ||
      (r.technicianName ?? '').toLowerCase().includes(q) ||
      (r.jobNumber ?? '').toLowerCase().includes(q);
    const matchesStage = stageFilter === 'all' || r.stage === stageFilter;
    return matchesSearch && matchesStage;
  });

  const sorted = [...filtered].sort((a, b) => {
    const av = a[sortKey] as string;
    const bv = b[sortKey] as string;
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (key: SortKey) => {
    if (key === sortKey) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400 inline ml-1" />;
    return sortDir === 'asc'
      ? <ChevronUp className="h-3.5 w-3.5 text-orange-500 inline ml-1" />
      : <ChevronDown className="h-3.5 w-3.5 text-orange-500 inline ml-1" />;
  };

  const Th = ({ col, children }: { col: SortKey; children: React.ReactNode }) => (
    <th
      className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider cursor-pointer select-none whitespace-nowrap hover:text-slate-800"
      onClick={() => handleSort(col)}
    >
      {children}<SortIcon col={col} />
    </th>
  );

  const handleExport = () => {
    const headers = ['Job #', 'Plate', 'Make', 'Model', 'Year', 'Owner', 'Phone', 'Technician', 'Bay', 'Service Type', 'Stage', 'Entry Date', 'Entry Time', 'Est. Completion', 'Notes'];
    const rows = sorted.map(r => [
      r.jobNumber, r.plate, r.make, r.model, r.year,
      r.ownerName, r.ownerPhone, r.technicianName,
      r.bayNumber ?? '—', r.serviceType, r.stage,
      r.entryDate, r.entryTime, r.estimatedCompletion, r.notes ?? '',
    ]);
    quickExcelExport(
      'Vehicles In Service',
      headers,
      rows,
      `vehicles-in-service-${new Date().toISOString().slice(0, 10)}`
    );
  };

  // Stage labels (translated)
  const stageLabels: Record<ServiceStage, string> = {
    'waiting-for-walkaround': t.visWaitingWalkaround,
    'waiting-for-approval': t.visWaitingApproval,
    'on-bay': t.visOnBay,
    'diagnosis': t.visDiagnosis,
    'service-completion-review': 'Service Review',
    'quality-control': t.visQualityControl,
    'washing': t.visWashing,
    'waiting-for-collection': t.visWaitingCollection,
    'completed': 'Completed',
  };

  // Stage summary counts
  const stageCounts = STAGE_DEFS.map(s => ({
    ...s,
    label: stageLabels[s.value],
    count: records.filter(r => r.stage === s.value).length,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-4xl font-bold text-slate-900">{t.visTitle}</h1>
          <p className="text-slate-600 mt-1">{records.length} vehicle{records.length !== 1 ? 's' : ''} currently in workshop</p>
        </div>
        <Button onClick={handleExport} className="bg-orange-600 hover:bg-orange-700 text-white">
          <Download className="h-4 w-4 mr-2" />
          {t.exportExcel}
        </Button>
      </div>

      {/* Stage summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stageCounts.map(s => {
          const Icon = s.Icon;
          return (
            <button
              key={s.value}
              onClick={() => setStageFilter(stageFilter === s.value ? 'all' : s.value)}
              className={`text-left p-4 rounded-xl border-2 transition-all ${
                stageFilter === s.value
                  ? `${s.bg} border-current ${s.color}`
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`flex items-center gap-2 mb-1 ${stageFilter === s.value ? s.color : 'text-slate-500'}`}>
                <Icon className="h-4 w-4" />
                <span className="text-xs font-medium">{s.label}</span>
              </div>
              <p className={`text-2xl font-bold ${stageFilter === s.value ? s.color : 'text-slate-900'}`}>
                {s.count}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-3">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search plate, owner, technician, job..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            {stageFilter !== 'all' && (
              <button
                onClick={() => setStageFilter('all')}
                className="text-xs text-orange-600 hover:underline"
              >
                Clear filter
              </button>
            )}
            <span className="text-sm text-slate-500">
              {sorted.length} result{sorted.length !== 1 ? 's' : ''}
            </span>
            <div className="ml-auto flex gap-2">
              <Button
                size="sm"
                variant={viewMode === 'kanban' ? 'default' : 'outline'}
                onClick={() => setViewMode('kanban')}
              >
                Kanban
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'table' ? 'default' : 'outline'}
                onClick={() => setViewMode('table')}
              >
                Table
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Kanban or Table View */}
      <Card>
        <CardContent className="p-0">
          {viewMode === 'kanban' ? (
            // ── Kanban Board ──
            <div className="p-4">
              <div className="flex gap-4 overflow-x-auto pb-4">
                {(['waiting-for-walkaround', 'waiting-for-approval', 'on-bay', 'diagnosis', 'service-completion-review', 'quality-control', 'washing', 'waiting-for-collection', 'completed'] as const).map(stage => {
                  const stageLabel: Record<typeof stage, string> = {
                    'waiting-for-walkaround': t.visWaitingWalkaround,
                    'waiting-for-approval': t.visWaitingApproval,
                    'on-bay': t.visOnBay,
                    'diagnosis': t.visDiagnosis,
                    'service-completion-review': 'Service Review',
                    'quality-control': t.visQualityControl,
                    'washing': t.visWashing,
                    'waiting-for-collection': t.visWaitingCollection,
                    'completed': 'Completed',
                  };
                  const stageVehicles = sorted.filter(v => v.stage === stage);
                  return (
                    <div
                      key={stage}
                      className="flex-shrink-0 w-80 bg-slate-50 rounded-lg border border-slate-200 p-3"
                    >
                      <div className="mb-3">
                        <h3 className="font-semibold text-sm text-slate-700">{stageLabel[stage]}</h3>
                        <p className="text-xs text-slate-500">{stageVehicles.length} vehicle{stageVehicles.length !== 1 ? 's' : ''}</p>
                      </div>
                      <div className="space-y-2">
                        {stageVehicles.length === 0 ? (
                          <div className="text-center py-8 text-slate-400 text-xs">No vehicles</div>
                        ) : (
                          stageVehicles.map(v => (
                            <div
                              key={v.id}
                              className="p-3 bg-white rounded border border-slate-200 hover:border-orange-400 hover:shadow-md transition-all"
                            >
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="flex-1 min-w-0">
                                  <p className="font-mono font-semibold text-sm text-slate-900">{v.plate}</p>
                                  <p className="text-xs text-slate-600">{v.make} {v.model}</p>
                                  <p className="text-xs text-slate-500 mt-1">{v.ownerName}</p>
                                  <p className="text-xs text-slate-500">{v.technicianName}</p>
                                </div>
                              </div>

                              {v.estimatedCompletion && (
                                <div className={`text-xs pt-2 border-t border-slate-200 mb-2 ${
                                  new Date(v.estimatedCompletion) < new Date() ? 'text-red-600 font-semibold' : 'text-slate-500'
                                }`}>
                                  Est: {new Date(v.estimatedCompletion).toLocaleDateString('pt-AO', { month: 'short', day: 'numeric' })}
                                </div>
                              )}

                              {/* Status Selector */}
                              <div className="pt-2 border-t border-slate-200 mb-2">
                                <label className="text-xs text-slate-500 block mb-1">Change Status:</label>
                                <StageSelect value={v.stage} onChange={s => handleStageChange(v.id, s)} />
                              </div>

                              {stage === 'waiting-for-approval' && (
                                <Button
                                  size="sm"
                                  className="w-full bg-orange-600 hover:bg-orange-700 text-white text-xs"
                                  onClick={() => openApprovalJobCard(v)}
                                >
                                  Open Job Card
                                </Button>
                              )}

                              {stage === 'washing' && (
                                <Button
                                  size="sm"
                                  className="w-full bg-green-600 hover:bg-green-700 text-white text-xs"
                                  onClick={() => {
                                    const job: Job = {
                                      id: generateSafeId(),
                                      jobNumber: v.jobNumber,
                                      customerId: 0,
                                      customerName: v.ownerName,
                                      vehicleMake: v.make,
                                      vehicleModel: v.model,
                                      vehicleYear: v.year,
                                      vehiclePlate: v.plate,
                                      startDate: v.entryDate,
                                      estimatedCompletionDate: v.estimatedCompletion,
                                      status: 'in-progress',
                                      assignedTechnicianName: v.technicianName,
                                      items: v.pendingJobItems || [],
                                      subtotal: 0,
                                      vatAmount: 0,
                                      total: 0,
                                      notes: v.notes,
                                    };
                                    setCompletionVehicle(v);
                                    setCompletionJob(job);
                                    setShowJobCompletionDialog(true);
                                  }}
                                >
                                  Complete Job
                                </Button>
                              )}

                              {stage === 'waiting-for-collection' && (
                                <Button
                                  size="sm"
                                  className="w-full bg-purple-600 hover:bg-purple-700 text-white text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                                  disabled={closureCheckLoading}
                                  onClick={() => handleCollectionTransition(v)}
                                >
                                  ✓ Finalize Job
                                </Button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            // ── Table View ──
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <Th col="plate">{t.vehPlate}</Th>
                  <Th col="make">{t.vehicle}</Th>
                  <Th col="ownerName">{t.vehOwner}</Th>
                  <Th col="technicianName">{t.technician}</Th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{t.aptBay}</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{t.aptServiceType}</th>
                  <Th col="stage">{t.visStage}</Th>
                  <Th col="entryDate">{t.date}</Th>
                  <Th col="estimatedCompletion">{t.visEstimatedCompletion}</Th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.notes}</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 && (
                  <tr>
                    <td colSpan={11} className="text-center py-12 text-slate-400">
                      No vehicles match the current filters.
                    </td>
                  </tr>
                )}
                {sorted.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">{r.plate}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Car className="h-4 w-4 text-slate-400 shrink-0" />
                        <div>
                          <p className="font-medium text-slate-900">{r.make} {r.model}</p>
                          <p className="text-xs text-slate-500">{r.year} · {r.jobNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-slate-400 shrink-0" />
                        <div>
                          <p className="font-medium text-slate-900">{r.ownerName}</p>
                          <p className="text-xs text-slate-500">{r.ownerPhone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="text-slate-700">{r.technicianName}</p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {r.bayNumber
                        ? <span className="inline-block bg-slate-100 text-slate-700 font-semibold rounded px-2 py-0.5 text-xs">Bay {r.bayNumber}</span>
                        : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{r.serviceType}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1.5">
                        <StageBadge stage={r.stage} />
                        <StageSelect value={r.stage} onChange={s => handleStageChange(r.id, s)} />
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>{r.entryDate}</span>
                        <span className="text-slate-400">{r.entryTime}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className={`flex items-center gap-1.5 ${isOverdue(r.estimatedCompletion) && r.stage !== 'waiting-for-collection' && r.stage !== 'waiting-for-approval' && r.stage !== 'completed' ? 'text-red-600' : 'text-slate-600'}`}>
                        {isOverdue(r.estimatedCompletion) && r.stage !== 'waiting-for-collection' && r.stage !== 'waiting-for-approval' && r.stage !== 'completed'
                          ? <CheckCircle2 className="h-3.5 w-3.5 text-red-400" />
                          : <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />}
                        <span>{r.estimatedCompletion}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 max-w-xs">
                      <span className="text-xs text-slate-500 italic">{r.notes ?? '—'}</span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {r.stage === 'waiting-for-approval' && onJobCreated && (
                        <Button
                          size="sm"
                          onClick={() => openApprovalJobCard(r)}
                          className="bg-orange-600 hover:bg-orange-700 text-white"
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" /> Open Job Card
                        </Button>
                      )}
                      {r.stage === 'washing' && (
                        <Button
                          size="sm"
                          onClick={() => {
                            const job: Job = {
                              id: generateSafeId(),
                              jobNumber: r.jobNumber,
                              customerId: 0,
                              customerName: r.ownerName,
                              vehicleMake: r.make,
                              vehicleModel: r.model,
                              vehicleYear: r.year,
                              vehiclePlate: r.plate,
                              startDate: r.entryDate,
                              estimatedCompletionDate: r.estimatedCompletion,
                              status: 'in-progress',
                              assignedTechnicianName: r.technicianName,
                              items: r.pendingJobItems || [],
                              subtotal: 0,
                              vatAmount: 0,
                              total: 0,
                              notes: r.notes,
                            };
                            setCompletionVehicle(r);
                            setCompletionJob(job);
                            setShowJobCompletionDialog(true);
                          }}
                          className="bg-green-600 hover:bg-green-700 text-white"
                        >
                          Complete Job
                        </Button>
                      )}
                      {r.stage === 'waiting-for-collection' && (
                        <Button
                          size="sm"
                          onClick={() => handleCollectionTransition(r)}
                          disabled={closureCheckLoading}
                          className="bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {closureCheckLoading ? 'Validating...' : '✓ Finalize Job'}
                        </Button>
                      )}
                      {r.stage === 'completed' && (
                        <div className="text-sm font-medium text-emerald-700">
                          ✓ Job Completed
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Approval Job Card Dialog ───────────────────────────────── */}
      {approvalVehicle && (
        <>
          <Dialog open={showApprovalJobDialog} onOpenChange={open => { if (!open) { setShowApprovalJobDialog(false); setApprovalVehicle(null); setApprovalJobItems([]); } }}>
            <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-orange-600" />
                  Open Job Card — {approvalVehicle.jobNumber}
                </DialogTitle>
                <DialogDescription>
                  {approvalVehicle.ownerName} · {approvalVehicle.make} {approvalVehicle.model} ({approvalVehicle.plate})
                  {approvalVehicle.bookedDate && <span className="ml-2 text-xs text-slate-400">Booked: {approvalVehicle.bookedDate}</span>}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {/* Vehicle info */}
                <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 rounded-lg p-4">
                  <div><span className="text-slate-500">Owner:</span> <span className="font-semibold ml-1">{approvalVehicle.ownerName}</span></div>
                  <div><span className="text-slate-500">Vehicle:</span> <span className="font-semibold ml-1">{approvalVehicle.make} {approvalVehicle.model} {approvalVehicle.year}</span></div>
                  <div><span className="text-slate-500">Plate:</span> <span className="font-mono font-semibold ml-1">{approvalVehicle.plate}</span></div>
                  <div><span className="text-slate-500">Technician:</span> <span className="font-semibold ml-1">{approvalVehicle.technicianName || '—'}</span></div>
                  <div><span className="text-slate-500">Service:</span> <span className="font-semibold ml-1">{approvalVehicle.serviceType}</span></div>
                  {approvalVehicle.bookedDate && <div><span className="text-slate-500">Booked Date:</span> <span className="font-semibold ml-1">{approvalVehicle.bookedDate}</span></div>}
                </div>

                {/* Parts & Labour */}
                <div>
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <h3 className="font-semibold text-slate-900">Parts &amp; Labour</h3>
                    <div className="flex gap-2 flex-wrap">
                      <Button size="sm" variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-50"
                        onClick={() => setShowApprovalPartsPicker(true)} disabled={parts.length === 0}>
                        <Plus className="h-4 w-4 mr-1" /> Add Parts
                      </Button>
                      <Button size="sm" variant="outline" className="border-orange-300 text-orange-700 hover:bg-orange-50"
                        onClick={() => setShowApprovalLabourPicker(true)} disabled={maintenancePacks.filter(p => p.isActive).length === 0}>
                        <Wrench className="h-4 w-4 mr-1" /> Add Labour
                      </Button>
                    </div>
                  </div>

                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-100 border-b">
                        <tr>
                          <th className="px-3 py-2 text-left">Description</th>
                          <th className="px-3 py-2 text-center w-20">Type</th>
                          <th className="px-3 py-2 text-right w-20">Qty / Hrs</th>
                          <th className="px-3 py-2 text-center w-24">Pay Type</th>
                          <th className="px-3 py-2 text-right w-20">FRT / Actual</th>
                          <th className="px-3 py-2 text-right w-32">Unit Price</th>
                          <th className="px-3 py-2 text-right w-32">Total</th>
                          <th className="px-3 py-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {approvalJobItems.length === 0 ? (
                          <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400 text-sm">No items — add parts or labour above</td></tr>
                        ) : (
                          approvalJobItems.map((item, idx) => (
                            <tr key={item.id} className="border-b">
                              <td className="px-3 py-2">{item.description}</td>
                              <td className="px-3 py-2 text-center">
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${item.isLabor ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                                  {item.isLabor ? 'Labour' : 'Part'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right">{item.quantity}</td>
                              <td className="px-3 py-2 text-center">
                                {item.isLabor ? (
                                  <select
                                    value={item.payType || 'customer-pay'}
                                    onChange={(e) => setApprovalJobItems(prev => prev.map((i, ix) =>
                                      ix === idx ? { ...i, payType: e.target.value as any } : i
                                    ))}
                                    className="text-xs px-1.5 py-0.5 border border-slate-300 rounded"
                                  >
                                    <option value="customer-pay">Customer</option>
                                    <option value="warranty">Warranty</option>
                                    <option value="internal">Internal</option>
                                  </select>
                                ) : (
                                  <span className="text-xs text-slate-500">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right text-xs">
                                {item.isLabor ? (
                                  <div className="flex gap-1 justify-end">
                                    <span>{item.frtHours || '—'}</span>
                                    <span>/</span>
                                    <input
                                      type="number"
                                      value={item.actualHours || ''}
                                      onChange={(e) => setApprovalJobItems(prev => prev.map((i, ix) =>
                                        ix === idx ? { ...i, actualHours: parseFloat(e.target.value) || undefined } : i
                                      ))}
                                      className="w-12 px-1 py-0.5 border border-slate-300 rounded text-xs"
                                      step="0.5"
                                    />
                                  </div>
                                ) : (
                                  <span>—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right">{fmtAOA(item.unitPrice)}</td>
                              <td className="px-3 py-2 text-right font-medium">{fmtAOA(item.total)}</td>
                              <td className="px-3 py-2 text-center">
                                <button onClick={() => setApprovalJobItems(prev => prev.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-600">
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {approvalJobItems.length > 0 && (() => {
                    const { subtotal, vatAmount, total } = calculateQuotationTotals(approvalJobItems, 0.14);
                    return (
                      <div className="flex justify-end mt-3">
                        <div className="text-sm space-y-1 min-w-48">
                          <div className="flex justify-between gap-8"><span className="text-slate-500">Subtotal</span><span>{fmtAOA(subtotal)}</span></div>
                          <div className="flex justify-between gap-8"><span className="text-slate-500">VAT (14%)</span><span>{fmtAOA(vatAmount)}</span></div>
                          <div className="flex justify-between gap-8 font-bold border-t pt-1"><span>Total</span><span>{fmtAOA(total)}</span></div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => { setShowApprovalJobDialog(false); setApprovalVehicle(null); setApprovalJobItems([]); }}>
                  Cancel
                </Button>
                <Button onClick={saveApprovalJobCard} disabled={!onJobCreated} className="bg-orange-600 hover:bg-orange-700 text-white">
                  <CheckCircle2 className="h-4 w-4 mr-1" /> Open Job Card
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <LabourPickerDialog open={showApprovalLabourPicker} onClose={() => setShowApprovalLabourPicker(false)}
            packs={maintenancePacks.filter(p => p.isActive)}
            onAdd={items => setApprovalJobItems(prev => [...prev, ...items])} />
          <PartsPickerDialog open={showApprovalPartsPicker} onClose={() => setShowApprovalPartsPicker(false)}
            parts={parts}
            onAdd={items => setApprovalJobItems(prev => [...prev, ...items])} />
          {/* Job Closure Modal - Review items before finalizing */}
          <JobClosureVerificationModal
            isOpen={showJobClosureModal}
            jobData={closingVehicle ? {
              jobNumber: closingVehicle.jobNumber,
              vehiclePlate: closingVehicle.plate,
              vehicleMake: closingVehicle.make,
              vehicleModel: closingVehicle.model,
              customerName: closingVehicle.ownerName,
              assignedTechnicianName: closingVehicle.technicianName,
              items: closingVehicle.pendingJobItems || [],
              subtotal: (closingVehicle.pendingJobItems || []).reduce((s: number, i: any) => s + (i.total || 0), 0),
              vatAmount: Math.round((closingVehicle.pendingJobItems || []).reduce((s: number, i: any) => s + (i.total || 0), 0) * 0.14 * 100) / 100,
              total: (() => {
                const sub = (closingVehicle.pendingJobItems || []).reduce((s: number, i: any) => s + (i.total || 0), 0);
                const vat = Math.round(sub * 0.14 * 100) / 100;
                return sub + vat;
              })(),
            } : null}
            onClose={() => {
              setShowJobClosureModal(false);
              setClosingVehicle(null);
              setClosureCheckResults(null);
            }}
            onConfirm={handleConfirmJobClosure}
          />

          {/* Legacy Dialog - will be removed */}
          <Dialog open={false} onOpenChange={() => {}}>
            <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto hidden">
              <DialogHeader>
                <DialogTitle>Finalizar Ordem de Trabalho</DialogTitle>
                <DialogDescription>
                  Revise os serviços e peças antes de finalizar a fatura
                </DialogDescription>
              </DialogHeader>

              {closingVehicle && (() => {
                const items = closingVehicle.pendingJobItems || [];
                const subtotal = items.reduce((s: number, i: any) => s + (i.total || 0), 0);
                const vatAmount = Math.round(subtotal * 0.14 * 100) / 100;
                const total = subtotal + vatAmount;

                const laborItems = items.filter((i: any) => i.isLabor);
                const partItems = items.filter((i: any) => !i.isLabor);

                return (
                  <div className="space-y-6">
                    {/* Vehicle Info */}
                    <div className="bg-slate-50 p-4 rounded-lg">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-slate-500 text-xs">Veículo</p>
                          <p className="font-semibold">{closingVehicle.make} {closingVehicle.model}</p>
                          <p className="text-slate-600">{closingVehicle.plate}</p>
                        </div>
                        <div>
                          <p className="text-slate-500 text-xs">Cliente</p>
                          <p className="font-semibold">{closingVehicle.ownerName}</p>
                          <p className="text-slate-600">Trabalho: {closingVehicle.jobNumber}</p>
                        </div>
                      </div>
                    </div>

                    {/* Labour Section */}
                    {laborItems.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                          <Wrench className="h-4 w-4" /> Mão-de-Obra ({laborItems.length})
                        </h3>
                        <div className="space-y-2 border rounded-lg">
                          {laborItems.map((item: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between p-3 border-b last:border-b-0 hover:bg-slate-50">
                              <div className="flex-1">
                                <p className="font-medium text-sm">{item.description}</p>
                                <p className="text-xs text-slate-500">{item.hours || item.frtHours || 0} horas</p>
                              </div>
                              <div className="text-right">
                                <p className="font-semibold">{fmtAOA(item.total)}</p>
                                <p className="text-xs text-slate-500">{fmtAOA(item.unitPrice)}/h</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Parts Section */}
                    {partItems.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                          <Package className="h-4 w-4" /> Peças ({partItems.length})
                        </h3>
                        <div className="space-y-2 border rounded-lg">
                          {partItems.map((item: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between p-3 border-b last:border-b-0 hover:bg-slate-50">
                              <div className="flex-1">
                                <p className="font-medium text-sm">{item.description}</p>
                                <p className="text-xs text-slate-500">Qtd: {item.quantity || item.qty || 1}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-semibold">{fmtAOA(item.total)}</p>
                                <p className="text-xs text-slate-500">{fmtAOA(item.unitPrice)}/un</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Empty State */}
                    {items.length === 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
                        <AlertCircle className="h-8 w-8 text-amber-600 mx-auto mb-2" />
                        <p className="text-amber-800 font-medium">Nenhum serviço adicionado</p>
                        <p className="text-sm text-amber-700">Esta ordem de trabalho será faturada com valor 0 AOA</p>
                      </div>
                    )}

                    {/* Totals */}
                    {items.length > 0 && (
                      <div className="bg-slate-100 p-4 rounded-lg space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">Subtotal</span>
                          <span className="font-medium">{fmtAOA(subtotal)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600">IVA (14%)</span>
                          <span className="font-medium">{fmtAOA(vatAmount)}</span>
                        </div>
                        <div className="flex justify-between text-lg border-t pt-2 font-bold">
                          <span>Total</span>
                          <span className="text-green-600">{fmtAOA(total)}</span>
                        </div>
                      </div>
                    )}

                    {/* Pre-Close Checklist */}
                    {closureCheckResults && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
                        <p className="text-sm font-semibold text-blue-900 mb-3">Verificação de Encerramento</p>

                        {/* Gates */}
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2">
                            {closureCheckResults.gates.jobCardStatus && closureCheckResults.gates.jobCardStatus !== 'INVOICED' ?
                              <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                              <AlertCircle className="h-4 w-4 text-red-600" />}
                            <span className={closureCheckResults.gates.jobCardStatus && closureCheckResults.gates.jobCardStatus !== 'INVOICED' ? 'text-green-700' : 'text-red-700'}>
                              Status: {closureCheckResults.gates.jobCardStatus}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {closureCheckResults.gates.customerExists ?
                              <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                              <AlertCircle className="h-4 w-4 text-red-600" />}
                            <span className={closureCheckResults.gates.customerExists ? 'text-green-700' : 'text-red-700'}>
                              Cliente: {closureCheckResults.gates.customerName || 'Não encontrado'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {closureCheckResults.gates.itemsPresent ?
                              <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                              <AlertCircle className="h-4 w-4 text-amber-600" />}
                            <span className={closureCheckResults.gates.itemsPresent ? 'text-green-700' : 'text-amber-700'}>
                              Itens: {closureCheckResults.gates.itemsCount} item{closureCheckResults.gates.itemsCount !== 1 ? 's' : ''} {!closureCheckResults.gates.itemsPresent ? '(será faturado com valor 0)' : ''}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {closureCheckResults.gates.invoiceStatus === 'PAID' || closureCheckResults.gates.invoiceStatus === 'POSTED_TO_ACCOUNT' ?
                              <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                              <AlertCircle className="h-4 w-4 text-blue-600" />}
                            <span className={closureCheckResults.gates.invoiceStatus === 'PAID' ? 'text-green-700' : 'text-blue-700'}>
                              Fatura: {closureCheckResults.gates.invoiceStatus || 'Será criada'} ({closureCheckResults.gates.invoiceNumber})
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {closureCheckResults.gates.requiredFieldsPresent.technicianName ?
                              <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                              <AlertCircle className="h-4 w-4 text-amber-600" />}
                            <span className={closureCheckResults.gates.requiredFieldsPresent.technicianName ? 'text-green-700' : 'text-amber-700'}>
                              Técnico: {closureCheckResults.gates.requiredFieldsPresent.technicianName ? 'Registado' : 'Não definido'}
                            </span>
                          </div>
                        </div>

                        {/* Warnings */}
                        {closureCheckResults.warnings && closureCheckResults.warnings.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-blue-200 space-y-1 text-xs text-blue-800">
                            {closureCheckResults.warnings.map((w: string, i: number) => (
                              <div key={i} className="flex gap-2">
                                <span>⚠️</span>
                                <span>{w}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowJobClosureModal(false);
                    setClosingVehicle(null);
                    setClosureCheckResults(null);
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleConfirmJobClosure}
                  disabled={closureCheckResults?.blockers?.length > 0}
                  className="bg-green-600 hover:bg-green-700 text-white gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirmar Encerramento
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <ServiceCompletionReview
            open={showCompletionReview}
            vehicle={reviewVehicle}
            onClose={() => {
              setShowCompletionReview(false);
              setReviewVehicle(null);
            }}
            onApprove={handleCompletionReviewApprove}
            onRework={handleCompletionReviewRework}
          />

          {/* Job Completion Dialog - Add items, discounts, finalize job */}
          {completionJob && (
            <JobCompletionDialog
              job={completionJob}
              isOpen={showJobCompletionDialog}
              onClose={() => {
                setShowJobCompletionDialog(false);
                setCompletionVehicle(null);
                setCompletionJob(null);
              }}
              onConfirm={handleJobCompletion}
            />
          )}
        </>
      )}
    </div>
  );
}
