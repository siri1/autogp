"use client";

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTechnicians, useServiceAdvisors } from '@/hooks/useUsers';
import { AppointmentStatus, AppointmentStatusType, StatusLabels, StatusColors, ModuleQueues } from '@/lib/constants/appointmentStatus';
import { confirmarRecepcao, aceitarOrcamento, criarOrdemServico, terminarTrabalho, emitirFatura, registarPagamento } from '@/lib/actions/appointmentActions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Calendar,
  Clock,
  User,
  Car,
  Phone,
  Mail,
  Plus,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
  Search,
  Wrench,
  FileText,
  Trash2,
  Receipt,
  ClipboardList,
  LayoutList,
  Table2,
  X,
  Package,
  Loader2,
} from 'lucide-react';
import { quickExcelExport } from '@/lib/advanced-excel-export';
import { generateSafeId } from '@/lib/id-utils';
import { loadAppointments } from '@/lib/load-records';
import { type CRMCustomer, fullName } from '@/lib/crm-data';
import { type MaintenancePack } from '@/lib/maintenance-packs';
import { type VehicleInspection } from '@/lib/vehicle-inspection';
import type { VehicleInService } from '@/components/VehiclesInService';
import { type Vehicle } from '@/components/VehicleDatabase';
import WalkAroundInspection from '@/components/WalkAroundInspection';
import VehicleReceptionInspection, { type DamageMarker } from '@/components/VehicleReceptionInspection';
import { type Part } from '@/components/PartsInventory';
import LabourPickerDialog from '@/components/LabourPickerDialog';
import PartsPickerDialog from '@/components/PartsPickerDialog';
import {
  type QuotationItem,
  type Job,
  type Quotation,
  generateJobNumber,
  generateInvoiceNumber,
  generateQuotationNumber,
  calculateQuotationTotals,
  convertJobToInvoice,
  exportInvoiceToPDF,
  exportQuotationToPDF,
} from '@/lib/quotation-invoice';
import { generateAppointmentSlipPDF } from '@/lib/appointment-slip';
import CarReceptionSheet, { type CarReceptionSheetData } from '@/components/CarReceptionSheet';

// ── Types ──────────────────────────────────────────────────────────────────

export interface Appointment {
  id: number;
  appointmentNumber: string;
  date: string;
  time: string;
  duration: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  serviceType: string;
  description: string;
  assignedTechnicianId?: number;
  assignedTechnicianName?: string;
  serviceAdvisorId?: number;
  serviceAdvisorName?: string;
  status: AppointmentStatusType;
  bayNumber?: number;
  estimatedCost?: number;
  notes?: string;
  createdDate: string;
  confirmedDate?: string;
  jobCardId?: number;
  quotationId?: number;
  walkAroundInspectionId?: number;
  mileageOnArrival?: number;
  fuelLevel?: string;
  damageMarkers?: DamageMarker[];
}


// ── Sample data ────────────────────────────────────────────────────────────

export const SAMPLE_APPOINTMENTS: Appointment[] = [
  {
    id: 1,
    appointmentNumber: 'APT-2024-001',
    date: '2026-03-22',
    time: '09:00',
    duration: 2,
    customerId: 1,
    customerName: 'João Silva',
    customerPhone: '+244 923 456 789',
    customerEmail: 'joao.silva@email.ao',
    vehicleMake: 'Toyota',
    vehicleModel: 'Hilux',
    vehiclePlate: 'LD-12-34-AB',
    serviceType: 'GENERAL_SERVICE',
    description: 'Regular maintenance - oil change and full vehicle inspection',
    assignedTechnicianName: 'Mike Rodriguez',
    status: AppointmentStatus.MARCACAO,
    bayNumber: 2,
    estimatedCost: 35000,
    createdDate: '2026-03-18',
    confirmedDate: '2026-03-19',
  },
  {
    id: 2,
    appointmentNumber: 'APT-2024-002',
    date: '2026-03-22',
    time: '10:00',
    duration: 3,
    customerId: 2,
    customerName: 'Maria Costa',
    customerPhone: '+244 923 111 222',
    vehicleMake: 'BMW',
    vehicleModel: '320i',
    vehiclePlate: 'LD-45-67-CD',
    serviceType: 'REPAIR',
    description: 'Brake pads replacement and brake fluid change',
    assignedTechnicianName: 'Sarah Chen',
    status: AppointmentStatus.MARCACAO,
    bayNumber: 1,
    estimatedCost: 85000,
    createdDate: '2026-03-20',
  },
  {
    id: 3,
    appointmentNumber: 'APT-2024-003',
    date: '2026-03-22',
    time: '14:00',
    duration: 1.5,
    customerId: 3,
    customerName: 'Pedro Santos',
    customerPhone: '+244 923 333 444',
    vehicleMake: 'Mercedes',
    vehicleModel: 'C-Class',
    vehiclePlate: 'LD-89-01-EF',
    serviceType: 'INSPECTION',
    description: 'Check engine light diagnostics',
    status: AppointmentStatus.MARCACAO,
    bayNumber: 3,
    estimatedCost: 25000,
    createdDate: '2026-03-20',
    confirmedDate: '2026-03-20',
  },
];

// Removed: SERVICE_ADVISORS and TECHNICIANS now loaded from API via hooks

// Fallback used only when no maintenance packs are configured
const FALLBACK_SERVICE_TYPES = [
  { value: 'GENERAL_SERVICE', label: 'General Service' },
  { value: 'REPAIR', label: 'Repair' },
  { value: 'WARRANTY', label: 'Warranty' },
  { value: 'BODY_WORK', label: 'Body Work' },
  { value: 'ELECTRICAL', label: 'Electrical' },
  { value: 'TYRES', label: 'Tyres' },
  { value: 'INSPECTION', label: 'Inspection' },
  { value: 'OTHER', label: 'Other' },
];

const TIME_SLOTS = [
  '08:00', '09:00', '10:00', '11:00', '12:00',
  '13:00', '14:00', '15:00', '16:00', '17:00',
];

// ── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n: number) => `${n.toLocaleString('pt-AO', { minimumFractionDigits: 2 })} Kz`;
const today = () => new Date().toISOString().split('T')[0];
const getTodayMinusOffset = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
};
const newItem = (id: number, isLabor: boolean): QuotationItem => ({
  id, description: '', quantity: 1, unitPrice: 0, total: 0, isLabor,
  ...(isLabor ? { estimatedHours: 1 } : { partNumber: '' }),
});

// Map service type names to Prisma enum values (handles both fallback types and maintenance pack names)
const mapServiceTypeToEnum = (serviceType: string | undefined): string => {
  if (!serviceType) return 'GENERAL_SERVICE';

  const validEnums = [
    'GENERAL_SERVICE', 'REPAIR', 'WARRANTY', 'BODY_WORK',
    'ELECTRICAL', 'TYRES', 'INSPECTION', 'OTHER'
  ];

  // If already a valid enum, return as-is
  if (validEnums.includes(serviceType)) return serviceType;

  // Try to map by keywords or patterns
  const lower = serviceType.toLowerCase();
  if (lower.includes('brake') || lower.includes('suspension') || lower.includes('service'))
    return 'REPAIR';
  if (lower.includes('electric') || lower.includes('electrical'))
    return 'ELECTRICAL';
  if (lower.includes('tire') || lower.includes('tyre'))
    return 'TYRES';
  if (lower.includes('diagnos') || lower.includes('inspection'))
    return 'INSPECTION';
  if (lower.includes('body') || lower.includes('paint'))
    return 'BODY_WORK';
  if (lower.includes('warrant'))
    return 'WARRANTY';

  // Default to GENERAL_SERVICE
  return 'GENERAL_SERVICE';
};


// ── Props ──────────────────────────────────────────────────────────────────

interface AppointmentBookingProps {
  customers?: CRMCustomer[];
  vehicles?: Vehicle[];
  onCustomersChange?: (customers: CRMCustomer[]) => void;
  onVehiclesChange?: (vehicles: Vehicle[]) => void;
  appointments?: Appointment[];
  onAppointmentsChange?: (appointments: Appointment[]) => void;
  onVehicleInService?: (vehicle: VehicleInService) => void;
  maintenancePacks?: MaintenancePack[];
  parts?: Part[];
  quotations?: Quotation[];
  onInspectionRequested?: (appointment: Appointment) => void;
  onViewChange?: (view: string) => void;
  appointmentError?: {
    type: 'DOUBLE_BOOKING' | 'VALIDATION' | 'SERVER_ERROR'
    message: string
    conflictTime?: string
    conflictAdvisor?: string
  } | null;
  onAppointmentErrorChange?: (error: any) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export default function AppointmentBooking({
  customers = [],
  vehicles = [],
  onCustomersChange,
  onVehiclesChange,
  appointments: externalAppointments,
  onAppointmentsChange,
  onVehicleInService,
  maintenancePacks = [],
  parts = [],
  quotations: externalQuotations = [],
  onInspectionRequested,
  onViewChange,
  appointmentError,
  onAppointmentErrorChange,
}: AppointmentBookingProps) {
  const { t, language } = useLanguage();
  const { technicians, loading: techLoading } = useTechnicians();
  const { advisors, loading: advisorLoading } = useServiceAdvisors();

  const [internalAppointments, setInternalAppointments] = useState<Appointment[]>(SAMPLE_APPOINTMENTS);

  const appointments = externalAppointments ?? internalAppointments;

  const setAppointments = (updater: (prev: Appointment[]) => Appointment[]) => {
    const next = updater(appointments);
    if (!externalAppointments) setInternalAppointments(next);
    onAppointmentsChange?.(next);
  };

  // Main tab view: calendar, list, today, history
  const [mainViewTab, setMainViewTab] = useState<'calendar' | 'list' | 'today' | 'history'>('calendar');

  // Calendar view state
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string | null>(null);

  // List view filters
  const [listFilterStatus, setListFilterStatus] = useState<string>('all');
  const [listFilterAdvisor, setListFilterAdvisor] = useState<string>('all');
  const [listSearchTerm, setListSearchTerm] = useState('');
  const [listDateFrom, setListDateFrom] = useState('');
  const [listDateTo, setListDateTo] = useState('');

  const [showNewAppointmentDialog, setShowNewAppointmentDialog] = useState(false);
  const [showAppointmentDetailModal, setShowAppointmentDetailModal] = useState(false);
  const [selectedAppointmentDetail, setSelectedAppointmentDetail] = useState<Appointment | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Sync external appointments to internal state so new appointments include all previous ones
  useEffect(() => {
    if (externalAppointments) {
      setInternalAppointments(externalAppointments);
    }
  }, [externalAppointments]);

  // Today's appointments view mode (list vs diary)
  const [todayViewMode, setTodayViewMode] = useState<'list' | 'diary'>('list');
  const [diaryWeekStart, setDiaryWeekStart] = useState(getTodayMinusOffset(0));

  // History view enhancements
  type HistorySortKey = 'date-desc' | 'date-asc' | 'customer-az' | 'status' | 'cost-high' | 'cost-low';
  const [historyViewMode, setHistoryViewMode] = useState<'cards' | 'table'>('table');
  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [historySort, setHistorySort] = useState<HistorySortKey>('date-desc');
  const [filterServiceType, setFilterServiceType] = useState('all');

  // Job card state
  const [jobCards, setJobCards] = useState<Record<number, Job>>({});
  const [showJobCardDialog, setShowJobCardDialog] = useState(false);
  const [activeJobApt, setActiveJobApt] = useState<Appointment | null>(null);
  const [editingJob, setEditingJob] = useState<Job | null>(null);

  // Quotation state
  const [quotations, setQuotations] = useState<Record<number, Quotation>>({});
  const [showQuotationDialog, setShowQuotationDialog] = useState(false);
  const [activeQuotationApt, setActiveQuotationApt] = useState<Appointment | null>(null);
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null);
  const [showQuotationPartsPicker, setShowQuotationPartsPicker] = useState(false);
  const [showQuotationLabourPicker, setShowQuotationLabourPicker] = useState(false);

  // Rebook state
  const [showRebookDialog, setShowRebookDialog] = useState(false);
  const [rebookApt, setRebookApt] = useState<Appointment | null>(null);
  const [rebookDate, setRebookDate] = useState('');
  const [rebookTime, setRebookTime] = useState('09:00');

  // Inspection modal state
  const [showInspectionModal, setShowInspectionModal] = useState(false);
  const [inspectionApt, setInspectionApt] = useState<Appointment | null>(null);

  // Check-In modal state
  const [showCheckInDialog, setShowCheckInDialog] = useState(false);
  const [checkInApt, setCheckInApt] = useState<Appointment | null>(null);
  const [checkInMileage, setCheckInMileage] = useState('');
  const [checkInFuel, setCheckInFuel] = useState('1/2');
  const [lastMileage, setLastMileage] = useState<number | null>(null);
  const [isExistingVehicle, setIsExistingVehicle] = useState(false);

  // Defect marking modal state (before reception sheet)
  const [showDefectMarking, setShowDefectMarking] = useState(false);
  const [defectMarkingApt, setDefectMarkingApt] = useState<Appointment | null>(null);
  const [defectMarkers, setDefectMarkers] = useState<any[]>([]);

  // Car Reception Sheet modal state
  const [showReceptionSheet, setShowReceptionSheet] = useState(false);
  const [receptionApt, setReceptionApt] = useState<Appointment | null>(null);

  const [newAppointment, setNewAppointment] = useState<Partial<Appointment>>({
    date: today(), time: '09:00', duration: 60, status: AppointmentStatus.MARCACAO, serviceType: 'GENERAL_SERVICE',
  });

  // Customer / vehicle picker state
  const [customerSearch, setCustomerSearch] = useState('');
  const [pickedCustomer, setPickedCustomer] = useState<CRMCustomer | null>(null);
  const [pickedVehicle, setPickedVehicle] = useState<Vehicle | null>(null);
  const [showCreateCustomer, setShowCreateCustomer] = useState(false);
  const [showCreateVehicle, setShowCreateVehicle] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ firstName: '', lastName: '', phone: '', email: '' });
  const [newVehicleForm, setNewVehicleForm] = useState({ make: '', model: '', plate: '', year: new Date().getFullYear() });

  // Payment processing states
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [paymentApt, setPaymentApt] = useState<Appointment | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'dinheiro' | 'transferencia' | 'mobile' | 'cheque'>('dinheiro');
  const [amountTendered, setAmountTendered] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

  // Reception completion states
  const [isCompleting, setIsCompleting] = useState(false);
  const [completingAptId, setCompletingAptId] = useState<number | null>(null);

  // ── Customer / vehicle picker helpers ────────────────────────────────────

  const resetPicker = () => {
    setCustomerSearch('');
    setPickedCustomer(null);
    setPickedVehicle(null);
    setShowCreateCustomer(false);
    setShowCreateVehicle(false);
    setNewCustomerForm({ firstName: '', lastName: '', phone: '', email: '' });
    setNewVehicleForm({ make: '', model: '', plate: '', year: new Date().getFullYear() });
  };

  const pickCustomer = (c: CRMCustomer) => {
    setPickedCustomer(c);
    setPickedVehicle(null);
    setShowCreateCustomer(false);
    setNewAppointment(prev => ({
      ...prev,
      customerId: c.id,
      customerName: fullName(c),
      customerPhone: c.phone,
      customerEmail: c.email,
      vehicleMake: undefined, vehicleModel: undefined, vehiclePlate: undefined,
    }));
  };

  const pickVehicle = (v: Vehicle) => {
    setPickedVehicle(v);
    setShowCreateVehicle(false);
    setNewAppointment(prev => ({
      ...prev,
      vehicleMake: v.make,
      vehicleModel: v.model,
      vehiclePlate: v.plate,
    }));
  };

  const createCustomer = () => {
    const c: CRMCustomer = {
      id: Math.max(0, ...customers.map(x => x.id)) + 1,
      firstName: newCustomerForm.firstName,
      lastName: newCustomerForm.lastName,
      phone: newCustomerForm.phone,
      email: newCustomerForm.email,
      status: 'active',
      customerSince: today(),
      preferredContact: 'phone',
      tags: [],
      notes: [],
    };
    if (onCustomersChange) onCustomersChange([...customers, c]);
    pickCustomer(c);
    setShowCreateCustomer(false);
  };

  const createVehicle = () => {
    if (!pickedCustomer) return;
    const v: Vehicle = {
      id: generateSafeId(),
      plate: newVehicleForm.plate.toUpperCase(),
      vin: '',
      make: newVehicleForm.make,
      model: newVehicleForm.model,
      year: newVehicleForm.year,
      color: '',
      engineType: '',
      transmission: '',
      currentMileage: 0,
      ownerId: pickedCustomer.id,
      ownerName: fullName(pickedCustomer),
      ownerPhone: pickedCustomer.phone,
      ownerEmail: pickedCustomer.email,
      firstRegistered: today(),
    };
    if (onVehiclesChange) onVehiclesChange([...vehicles, v]);
    pickVehicle(v);
    setShowCreateVehicle(false);
  };

  const filteredCustomers = customers.filter(c => {
    const q = customerSearch.toLowerCase();
    return fullName(c).toLowerCase().includes(q) || c.phone.includes(q) || c.email.toLowerCase().includes(q) || (c.company ?? '').toLowerCase().includes(q);
  });

  const approvedQuotationPlates = new Set(
    externalQuotations
      .filter(q => q.status === 'approved')
      .map(q => q.vehiclePlate)
  );

  const customerVehicles = pickedCustomer && Array.isArray(vehicles)
    ? vehicles.filter(v => v.ownerId === pickedCustomer.id && !approvedQuotationPlates.has(v.plate))
    : [];

  // ── Status badge ──────────────────────────────────────────────────────────

  const getStatusBadge = (status: Appointment['status']) => {
    // Map each status to its icon
    const statusIcons: Record<AppointmentStatusType, React.ComponentType<any>> = {
      [AppointmentStatus.MARCACAO]: Clock,
      [AppointmentStatus.RECEPCAO_CONFIRMADA]: CheckCircle,
      [AppointmentStatus.ORCAMENTACAO]: FileText,
      [AppointmentStatus.ORCAMENTO_ACEITE]: CheckCircle,
      [AppointmentStatus.ORDEM_SERVICO]: Wrench,
      [AppointmentStatus.TRABALHO_CONCLUIDO]: CheckCircle,
      [AppointmentStatus.FATURADO]: Receipt,
      [AppointmentStatus.PAGO]: CheckCircle,
      [AppointmentStatus.CANCELADO]: XCircle,
    };

    const colorClass = StatusColors[status];
    const Icon = statusIcons[status] || AlertCircle;
    const label = StatusLabels[status] || status;

    return (
      <Badge className={colorClass}>
        <Icon className="h-3 w-3 mr-1" />{label}
      </Badge>
    );
  };

  // ── Appointment CRUD ──────────────────────────────────────────────────────

  const [savingAppointment, setSavingAppointment] = useState(false);
  const submitAppointment = async () => {
    setSavingAppointment(true);
    try {
      await saveAppointment();
    } finally {
      setSavingAppointment(false);
    }
  };

  const saveAppointment = async () => {
    // Validate required fields
    if (!newAppointment.serviceType || newAppointment.serviceType === '') {
      onAppointmentErrorChange?.({
        type: 'VALIDATION',
        message: 'Por favor, selecione um tipo de serviço antes de continuar.'
      });
      alert('Por favor, selecione um tipo de serviço.');
      return;
    }

    // Create appointment object without ID (will be assigned by database)
    // Convert date to proper ISO format for database
    const dateObj = new Date(newAppointment.date! + 'T00:00:00.000Z');

    const aptData: any = {
      date: dateObj,
      time: newAppointment.time!,
      duration: newAppointment.duration!,
      customerId: pickedCustomer?.id || 0,
      customerName: newAppointment.customerName!,
      customerPhone: newAppointment.customerPhone!,
      customerEmail: newAppointment.customerEmail,
      vehicleMake: newAppointment.vehicleMake!,
      vehicleModel: newAppointment.vehicleModel!,
      vehiclePlate: newAppointment.vehiclePlate!,
      serviceType: newAppointment.serviceType!,
      description: newAppointment.description!,
      status: AppointmentStatus.MARCACAO,
      estimatedCost: newAppointment.estimatedCost,
      bayNumber: newAppointment.bayNumber,
      notes: newAppointment.notes,
      createdDate: today(),
    };

    // Only include optional foreign keys if they have valid values
    if (newAppointment.assignedTechnicianId && newAppointment.assignedTechnicianId > 0) {
      aptData.assignedTechnicianId = newAppointment.assignedTechnicianId;
      aptData.assignedTechnicianName = newAppointment.assignedTechnicianName;
    }
    // Note: Don't send serviceAdvisorId - it's optional and causes foreign key errors if invalid
    // Service advisor can be assigned after appointment creation if needed

    // Persist to database first. The server assigns the appointment number.
    let appointmentNumber = '';
    try {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([aptData]),
      });

      if (!response.ok) {
        let errorMsg = 'Unknown error';
        try {
          const error = await response.json();
          errorMsg = error.errors?.join('; ') || error.error || error.message || 'Unknown error';
        } catch {
          errorMsg = `Server error (${response.status})`;
        }
        alert(`Erro ao criar marcação: ${errorMsg}`);
        onAppointmentErrorChange?.({
          type: 'SERVER_ERROR',
          message: `Erro ao criar marcação: ${errorMsg}`
        });
        return;
      }

      appointmentNumber = (await response.json()).createdNumbers?.[0] ?? '';

      // Re-fetch appointments from database to get the real IDs
      try {
        const updatedAppointments = await loadAppointments<Appointment>();
        setAppointments(() => updatedAppointments);
      } catch (refreshError) {
        console.warn('Could not refresh appointments list:', refreshError);
      }
    } catch (error) {
      console.error('Failed to save appointment:', error);
      const errorMsg = error instanceof Error ? error.message : 'Falha na comunicação com servidor';
      alert(`Erro ao criar marcação: ${errorMsg}`);
      onAppointmentErrorChange?.({
        type: 'SERVER_ERROR',
        message: `Erro ao criar marcação: ${errorMsg}`
      });
      return;
    }

    // Create final appointment object with correct data
    const apt = { ...aptData, appointmentNumber } as Appointment;

    // Persist vehicle to CRM if it doesn't exist or update association
    if (pickedCustomer && pickedVehicle) {
      const existingVehicle = vehicles.find(v => v.plate === pickedVehicle.plate);

      if (existingVehicle) {
        // Vehicle exists, ensure it's associated with this customer
        if (existingVehicle.ownerId !== pickedCustomer.id) {
          onVehiclesChange?.([
            ...vehicles.map(v =>
              v.plate === pickedVehicle.plate
                ? {
                    ...v,
                    ownerId: pickedCustomer.id,
                    ownerName: newAppointment.customerName!,
                    ownerPhone: newAppointment.customerPhone!,
                    ownerEmail: newAppointment.customerEmail || '',
                  }
                : v
            ),
          ]);
        }
      } else {
        // Vehicle doesn't exist, create it and associate with customer
        const newVehicle: Vehicle = {
          id: generateSafeId(),
          plate: pickedVehicle.plate,
          vin: pickedVehicle.vin || '',
          make: pickedVehicle.make,
          model: pickedVehicle.model,
          year: pickedVehicle.year,
          color: pickedVehicle.color || '',
          engineType: pickedVehicle.engineType || '',
          transmission: pickedVehicle.transmission || '',
          currentMileage: pickedVehicle.currentMileage || 0,
          ownerId: pickedCustomer.id,
          ownerName: newAppointment.customerName!,
          ownerPhone: newAppointment.customerPhone!,
          ownerEmail: newAppointment.customerEmail || '',
          firstRegistered: today(),
          notes: `Added via appointment ${apt.appointmentNumber}`,
        };
        onVehiclesChange?.([newVehicle, ...vehicles]);
      }
    }

    // UI state cleanup (appointment already persisted and reloaded from database)
    setShowNewAppointmentDialog(false);
    setNewAppointment({ date: today(), time: '09:00', duration: 60, status: AppointmentStatus.MARCACAO, serviceType: 'GENERAL_SERVICE' });
    resetPicker();
  };



  const handleCheckIn = async (apt: Appointment) => {
    setCheckInApt(apt);
    setDefectMarkingApt(apt);
    setCheckInMileage('');
    setCheckInFuel('1/2');
    setDefectMarkers([]);

    // Load vehicle data from database
    try {
      const res = await fetch(`/api/vehicle-checkin?plate=${encodeURIComponent(apt.vehiclePlate)}`);
      if (res.ok) {
        try {
          const data = await res.json();
          if (data.found && data.currentMileage !== null) {
            setLastMileage(data.currentMileage);
            setIsExistingVehicle(true);
          } else {
            setLastMileage(null);
            setIsExistingVehicle(false);
          }
        } catch (parseError) {
          console.error('Failed to parse vehicle data response:', parseError);
          setLastMileage(null);
          setIsExistingVehicle(false);
        }
      } else {
        console.warn(`Vehicle lookup returned status ${res.status}`);
        setLastMileage(null);
        setIsExistingVehicle(false);
      }
    } catch (e) {
      console.error('Failed to load vehicle data:', e);
      setLastMileage(null);
      setIsExistingVehicle(false);
    }

    // Show defect marking modal first (before reception sheet)
    setShowDefectMarking(true);
  };

  const handleReceptionInspectionComplete = async (data: {
    damageMarkers: DamageMarker[];
    mileageOnArrival: number;
    fuelLevel: string;
  }) => {
    if (!defectMarkingApt) {
      alert('Erro: Nenhuma marcação selecionada.');
      return;
    }

    try {
      // Call server action: atomic transition MARCACAO → ORCAMENTACAO
      const result = await confirmarRecepcao(defectMarkingApt.id, {
        damageMarkers: data.damageMarkers,
        fuelLevelOnArrival: data.fuelLevel as 'E' | '1/4' | '1/2' | '3/4' | 'F',
        kilometragemEntrada: data.mileageOnArrival,
      });

      if (!result.success) {
        alert(`Erro ao confirmar recepção: ${result.message}`);
        return;
      }

      // Update local state: vehicle moves directly to ORCAMENTACAO
      setAppointments(prev =>
        prev.map(apt =>
          apt.id === defectMarkingApt.id
            ? {
                ...apt,
                mileageOnArrival: data.mileageOnArrival,
                fuelLevel: data.fuelLevel,
                damageMarkers: data.damageMarkers as any,
                status: AppointmentStatus.ORCAMENTACAO,
              }
            : apt
        )
      );

      setShowDefectMarking(false);
      setDefectMarkingApt(null);
      alert('✓ Recepção confirmada.\nViatura pronta para orçamentação.');

      // Transition to quotations module after successful reception confirmation
      onViewChange?.('quotations');
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      alert(`Erro ao confirmar recepção:\n${errorMessage}`);
    }
  };

  const handleCompleteReception = async (apt: Appointment) => {
    // Prevent double-submission
    if (isCompleting || completingAptId === apt.id) return;

    setIsCompleting(true);
    setCompletingAptId(apt.id);

    try {
      // Advance status: RECEPCAO_CONFIRMADA → ORCAMENTACAO
      const response = await fetch(`/api/appointments/${apt.id}/reception`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: AppointmentStatus.ORCAMENTACAO,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMsg = errorData.error || response.statusText;
        console.error('Failed to complete reception:', errorMsg);
        alert(`Erro ao concluir recepção: ${errorMsg}\n\nTente novamente.`);
        return;
      }

      // Update local state
      setAppointments(prev =>
        prev.map(a =>
          a.id === apt.id
            ? { ...a, status: AppointmentStatus.ORCAMENTACAO }
            : a
        )
      );

      // Close detail modal if open
      setShowAppointmentDetailModal(false);

      // Show success message to user
      alert('✓ Recepção concluída.\nViatura movida para Orçamentação.');
    } catch (e) {
      console.error('Error completing reception:', e);
      alert('Erro ao concluir recepção. Verifique a consola.');
    } finally {
      setIsCompleting(false);
      setCompletingAptId(null);
    }
  };

  const handleCreateJob = async (apt: Appointment) => {
    if (!confirm(`Confirma a criação de uma Ordem de Serviço para ${apt.vehiclePlate}?`)) {
      return;
    }

    try {
      // Call server action to create job and transition to ORDEM_SERVICO
      const result = await criarOrdemServico(apt.id);

      if (!result.success) {
        alert(`Erro ao criar ordem de serviço: ${result.message}`);
        return;
      }

      // Update appointment status to ORDEM_SERVICO
      setAppointments(prev =>
        prev.map(a =>
          a.id === apt.id
            ? { ...a, status: AppointmentStatus.ORDEM_SERVICO, jobCardId: result.jobId }
            : a
        )
      );

      setShowAppointmentDetailModal(false);
      alert(`✓ Ordem de Serviço ${result.jobId} criada com sucesso.`);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      alert(`Erro ao criar ordem de serviço: ${errorMessage}`);
    }
  };

  const handleTerminateWork = async (apt: Appointment) => {
    if (!confirm(`Confirma o término do trabalho para ${apt.vehiclePlate}?`)) {
      return;
    }

    try {
      // Call server action to complete work
      const result = await terminarTrabalho(apt.id);

      if (!result.success) {
        alert(`Erro ao encerrar o trabalho: ${result.message}`);
        return;
      }

      // Update local state
      setAppointments(prev =>
        prev.map(a =>
          a.id === apt.id
            ? { ...a, status: AppointmentStatus.TRABALHO_CONCLUIDO }
            : a
        )
      );

      setShowAppointmentDetailModal(false);
      alert('✓ Trabalho encerrado. Pronto para faturar.');
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      alert(`Erro ao encerrar o trabalho: ${errorMessage}`);
    }
  };

  const handleIssueInvoice = async (apt: Appointment) => {
    if (!confirm(`Confirma a emissão de fatura para ${apt.vehiclePlate}?`)) {
      return;
    }

    try {
      // Call server action to create invoice and transition to FATURADO
      const result = await emitirFatura(apt.id);

      if (!result.success) {
        alert(`Erro ao emitir fatura: ${result.message}`);
        return;
      }

      // Update appointment status to FATURADO
      setAppointments(prev =>
        prev.map(a =>
          a.id === apt.id
            ? { ...a, status: AppointmentStatus.FATURADO }
            : a
        )
      );

      setShowAppointmentDetailModal(false);
      alert(`✓ Fatura emitida com sucesso.`);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      alert(`Erro ao emitir fatura: ${errorMessage}`);
    }
  };

  const handleProcessPayment = async () => {
    if (!paymentApt) return;

    const amountValue = parseFloat(amountTendered);
    if (isNaN(amountValue) || amountValue <= 0) {
      alert('Por favor, introduza um valor válido.');
      return;
    }

    try {
      // Call server action to register payment and transition to PAGO
      const result = await registarPagamento(
        paymentApt.id,
        amountValue,
        paymentMethod,
        paymentReference
      );

      if (!result.success) {
        alert(`Erro ao processar pagamento: ${result.message}`);
        return;
      }

      // Update appointment status to PAGO
      setAppointments(prev =>
        prev.map(a =>
          a.id === paymentApt.id
            ? { ...a, status: AppointmentStatus.PAGO }
            : a
        )
      );

      // Reset payment form
      setPaymentApt(null);
      setShowPaymentDialog(false);
      setAmountTendered('');
      setPaymentReference('');
      setPaymentDate(new Date().toISOString().split('T')[0]);
      setPaymentMethod('dinheiro');

      // Close detail modal
      setShowAppointmentDetailModal(false);

      alert('✓ Pagamento confirmado com sucesso!');
    } catch (e) {
      console.error('Error processing payment:', e);
      alert('Erro ao processar pagamento. Verifique a consola.');
    }
  };

  // Cancelling also cancels the linked quotation, job and invoice on the server
  const cancelAppointment = async (apt: Appointment) => {
    const response = await fetch(`/api/appointments/${apt.id}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Cancelled from the appointment list' }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      alert(`Erro ao cancelar: ${error.error || response.status}`);
      return;
    }
    setAppointments(prev => prev.map(a => a.id === apt.id ? { ...a, status: AppointmentStatus.CANCELADO } : a));
  };

  const persist = async (url: string, record: object) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([record]),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      alert(`Não foi possível guardar: ${error.error || response.status}`);
    }
  };

  const handleRebook = (apt: Appointment) => {
    setRebookApt(apt);
    setRebookDate(apt.date);
    setRebookTime(apt.time);
    setShowRebookDialog(true);
  };

  const confirmRebook = async () => {
    if (!rebookApt || !rebookDate) return;
    // A new booking: no id, number or linked records carried over from the old one
    const {
      id, appointmentNumber, jobCardId, quotationId, walkAroundInspectionId,
      ...details
    } = rebookApt;

    try {
      // Cancel the old one and create the new one in the same request
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          { ...rebookApt, status: AppointmentStatus.CANCELADO },
          { ...details, status: AppointmentStatus.MARCACAO, date: rebookDate, time: rebookTime, createdDate: today() },
        ]),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        alert(`Erro ao remarcar: ${error.error || response.status}`);
        return;
      }

      setShowRebookDialog(false);
      const updatedAppointments = await loadAppointments<Appointment>();
      setAppointments(() => updatedAppointments);
    } catch (e) {
      console.error('Failed to rebook appointment:', e);
      alert('Erro ao remarcar. Verifique a ligação ao servidor.');
    }
  };


  const startInspection = (apt: Appointment) => {
    setInspectionApt(apt);
    setShowInspectionModal(true);
  };

  const handleInspectionComplete = (inspectionId: number) => {
    if (!inspectionApt) return;
    // Mark appointment as in-progress with walkAroundInspectionId
    setAppointments(prev => prev.map(apt =>
      apt.id === inspectionApt.id
        ? {
            ...apt,
            walkAroundInspectionId: inspectionId,
          }
        : apt
    ));
    setShowInspectionModal(false);
    // Open job card for this appointment
    openJobCard(inspectionApt);
  };

  // ── Today / History views ─────────────────────────────────────────────────

  const todayStr = today();

  const todayApts = appointments
    .filter(apt => apt.date === todayStr && !apt.walkAroundInspectionId)
    .sort((a, b) => a.time.localeCompare(b.time));

  const historyApts = appointments
    .filter(apt => {
      // Skip appointments with walk-around inspections (they're preliminary)
      if (apt.walkAroundInspectionId) return false;

      // Show past appointments, OR completed/in-service appointments regardless of date
      const isPastApt = apt.date < todayStr;
      const isCompletedWork = [AppointmentStatus.ORDEM_SERVICO, AppointmentStatus.TRABALHO_CONCLUIDO, AppointmentStatus.FATURADO, AppointmentStatus.PAGO, AppointmentStatus.CANCELADO].includes(apt.status as any);
      if (!isPastApt && !isCompletedWork) return false;

      if (dateFrom && apt.date < dateFrom) return false;
      if (dateTo && apt.date > dateTo) return false;
      const q = searchTerm.toLowerCase();
      if (q && !apt.customerName.toLowerCase().includes(q) && !apt.vehiclePlate.toLowerCase().includes(q) && !apt.appointmentNumber.toLowerCase().includes(q)) return false;
      if (filterStatus !== 'all' && apt.status !== filterStatus) return false;
      if (filterServiceType !== 'all' && apt.serviceType !== filterServiceType) return false;
      return true;
    })
    .sort((a, b) => {
      switch (historySort) {
        case 'date-asc':    return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
        case 'customer-az': return a.customerName.localeCompare(b.customerName);
        case 'status':      return a.status.localeCompare(b.status);
        case 'cost-high':   return (b.estimatedCost ?? 0) - (a.estimatedCost ?? 0);
        case 'cost-low':    return (a.estimatedCost ?? 0) - (b.estimatedCost ?? 0);
        default:            return b.date.localeCompare(a.date) || a.time.localeCompare(b.time);
      }
    });

  const uniqueServiceTypes = Array.from(
    new Set(appointments.filter(apt => apt.date < todayStr).map(apt => apt.serviceType))
  ).sort();

  const exportHistory = () => {
    quickExcelExport(
      'Appointment History',
      ['Appointment #', 'Date', 'Time', 'Customer', 'Phone', 'Vehicle', 'Service Type', 'Technician', 'Bay', 'Status', 'Est. Cost (Kz)'],
      historyApts.map(apt => [
        apt.appointmentNumber,
        new Date(typeof apt.date === 'string' && !apt.date.includes('T') ? apt.date + 'T12:00:00' : apt.date).toLocaleDateString('pt-AO'),
        apt.time,
        apt.customerName,
        apt.customerPhone,
        `${apt.vehicleMake} ${apt.vehicleModel} (${apt.vehiclePlate})`,
        apt.serviceType,
        apt.assignedTechnicianName || 'Unassigned',
        apt.bayNumber?.toString() || 'N/A',
        apt.status,
        apt.estimatedCost?.toFixed(2) || '',
      ]),
      'appointment-history.xlsx'
    );
  };

  // ── Job Card ──────────────────────────────────────────────────────────────

  const openJobCard = (apt: Appointment) => {
    setActiveJobApt(apt);
    const existing = jobCards[apt.id];
    if (existing) {
      setEditingJob({ ...existing });
    } else {
      const jobNum = generateJobNumber(Object.keys(jobCards).length);
      setEditingJob({
        id: generateSafeId(),
        jobNumber: jobNum,
        customerId: apt.customerId,
        customerName: apt.customerName,
        vehicleMake: apt.vehicleMake,
        vehicleModel: apt.vehicleModel,
        vehiclePlate: apt.vehiclePlate,
        startDate: today(),
        estimatedCompletionDate: today(),
        status: 'in-progress',
        assignedTechnicianName: apt.assignedTechnicianName,
        items: [],
        subtotal: 0,
        vatAmount: 0,
        total: 0,
        notes: apt.description,
      });
    }
    setShowJobCardDialog(true);
  };

  const addJobItem = (isLabor: boolean) => {
    if (!editingJob) return;
    const id = generateSafeId();
    setEditingJob(prev => prev ? { ...prev, items: [...prev.items, newItem(id, isLabor)] } : prev);
  };

  const updateJobItem = (idx: number, field: keyof QuotationItem, value: any) => {
    if (!editingJob) return;
    const items = editingJob.items.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };
      updated.total = updated.quantity * updated.unitPrice;
      return updated;
    });
    const { subtotal, vatAmount, total } = calculateQuotationTotals(items);
    setEditingJob(prev => prev ? { ...prev, items, subtotal, vatAmount, total } : prev);
  };

  const removeJobItem = (idx: number) => {
    if (!editingJob) return;
    const items = editingJob.items.filter((_, i) => i !== idx);
    const { subtotal, vatAmount, total } = calculateQuotationTotals(items);
    setEditingJob(prev => prev ? { ...prev, items, subtotal, vatAmount, total } : prev);
  };

  const saveJobCard = () => {
    if (!editingJob || !activeJobApt) return;
    const isNew = !jobCards[activeJobApt.id];
    persist('/api/jobs', { ...editingJob, appointmentId: activeJobApt.id });
    setJobCards(prev => ({ ...prev, [activeJobApt.id]: editingJob }));
    setAppointments(prev => prev.map(apt =>
      apt.id === activeJobApt.id ? { ...apt, jobCardId: editingJob.id } : apt
    ));
    if (isNew && onVehicleInService) {
      const vehicle = vehicles.find(v => v.plate === activeJobApt.vehiclePlate);
      onVehicleInService({
        id: generateSafeId(),
        jobNumber: editingJob.jobNumber,
        plate: activeJobApt.vehiclePlate,
        make: activeJobApt.vehicleMake,
        model: activeJobApt.vehicleModel,
        year: vehicle?.year ?? new Date().getFullYear(),
        ownerName: activeJobApt.customerName,
        ownerPhone: activeJobApt.customerPhone,
        technicianName: activeJobApt.assignedTechnicianName ?? '',
        bayNumber: activeJobApt.bayNumber,
        serviceType: activeJobApt.serviceType,
        stage: 'on-bay',
        entryDate: today(),
        entryTime: new Date().toTimeString().slice(0, 5),
        estimatedCompletion: editingJob.estimatedCompletionDate,
        notes: editingJob.notes,
      });
    }
    setShowJobCardDialog(false);
  };

  const generateInvoice = () => {
    if (!editingJob || !activeJobApt) return;
    const saved = { ...editingJob, status: 'completed' as const };
    setJobCards(prev => ({ ...prev, [activeJobApt.id]: saved }));
    setAppointments(prev => prev.map(apt =>
      apt.id === activeJobApt.id ? { ...apt, jobCardId: saved.id } : apt
    ));
    const invoiceNum = generateInvoiceNumber(Object.keys(jobCards).length);
    const invoice = convertJobToInvoice(saved, invoiceNum);
    exportInvoiceToPDF(invoice, undefined, language);
    setShowJobCardDialog(false);
  };

  // ── Quotation ─────────────────────────────────────────────────────────────

  const openQuotation = (apt: Appointment) => {
    setActiveQuotationApt(apt);
    const existing = quotations[apt.id];
    if (existing) {
      setEditingQuotation({ ...existing });
    } else {
      const qtNum = generateQuotationNumber(Object.keys(quotations).length);
      const validUntil = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      setEditingQuotation({
        id: generateSafeId(),
        quotationNumber: qtNum,
        date: today(),
        validUntil,
        customerId: apt.customerId,
        customerName: apt.customerName,
        customerPhone: apt.customerPhone,
        customerEmail: apt.customerEmail,
        vehicleMake: apt.vehicleMake,
        vehicleModel: apt.vehicleModel,
        vehiclePlate: apt.vehiclePlate,
        items: [],
        subtotal: 0,
        vatRate: 0.14,
        vatAmount: 0,
        total: 0,
        status: 'draft',
        createdBy: 'Workshop',
        notes: apt.description,
      });
    }
    setShowQuotationDialog(true);
  };

  const addQuotationItemsFromPicker = (pickedItems: QuotationItem[]) => {
    if (!editingQuotation) return;
    const items = [...editingQuotation.items, ...pickedItems];
    const { subtotal, vatAmount, total } = calculateQuotationTotals(items, editingQuotation.vatRate);
    setEditingQuotation(prev => prev ? { ...prev, items, subtotal, vatAmount, total } : prev);
  };

  const removeQuotationItem = (idx: number) => {
    if (!editingQuotation) return;
    const items = editingQuotation.items.filter((_, i) => i !== idx);
    const { subtotal, vatAmount, total } = calculateQuotationTotals(items, editingQuotation.vatRate);
    setEditingQuotation(prev => prev ? { ...prev, items, subtotal, vatAmount, total } : prev);
  };

  const saveQuotation = (status?: Quotation['status']) => {
    if (!editingQuotation || !activeQuotationApt) return;
    const qt = status ? { ...editingQuotation, status } : editingQuotation;
    setQuotations(prev => ({ ...prev, [activeQuotationApt.id]: qt }));
    setAppointments(prev => prev.map(apt =>
      apt.id === activeQuotationApt.id ? { ...apt, quotationId: qt.id } : apt
    ));
    persist('/api/quotations', { ...qt, appointmentId: activeQuotationApt.id });
    if (status === 'sent') exportQuotationToPDF(qt, language);
    setShowQuotationDialog(false);
  };

  // ── Items table (shared by job card and quotation) ────────────────────────

  const ItemsTable = ({
    items, onAdd, onUpdate, onRemove, isLabor,
  }: {
    items: QuotationItem[];
    onAdd: (isLabor: boolean) => void;
    onUpdate: (idx: number, field: keyof QuotationItem, value: any) => void;
    onRemove: (idx: number) => void;
    isLabor: boolean;
  }) => {
    const filtered = items.filter(i => i.isLabor === isLabor);
    const allIdxs = items.reduce<number[]>((acc, item, idx) => {
      if (item.isLabor === isLabor) acc.push(idx);
      return acc;
    }, []);

    return (
      <div className="space-y-2">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                {isLabor ? (
                  <>
                    <th className="text-left px-3 py-2">Description</th>
                    <th className="text-right px-3 py-2 w-20">Hours</th>
                    <th className="text-right px-3 py-2 w-28">Rate (Kz)</th>
                    <th className="text-right px-3 py-2 w-28">Total (Kz)</th>
                    <th className="w-8" />
                  </>
                ) : (
                  <>
                    <th className="text-left px-3 py-2 w-28">Part #</th>
                    <th className="text-left px-3 py-2">Description</th>
                    <th className="text-right px-3 py-2 w-16">Qty</th>
                    <th className="text-right px-3 py-2 w-28">Unit Price</th>
                    <th className="text-right px-3 py-2 w-28">Total (Kz)</th>
                    <th className="w-8" />
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allIdxs.length === 0 && (
                <tr><td colSpan={isLabor ? 5 : 6} className="text-center text-slate-400 py-4 text-xs">No items yet</td></tr>
              )}
              {allIdxs.map((globalIdx, rowIdx) => {
                const item = items[globalIdx];
                return (
                  <tr key={item.id}>
                    {!isLabor && (
                      <td className="px-2 py-1">
                        <input
                          className="w-full border border-slate-200 rounded px-2 py-1 text-xs"
                          value={item.partNumber || ''}
                          onChange={e => onUpdate(globalIdx, 'partNumber', e.target.value)}
                          placeholder="Part #"
                        />
                      </td>
                    )}
                    <td className="px-2 py-1">
                      <input
                        className="w-full border border-slate-200 rounded px-2 py-1 text-xs"
                        value={item.description}
                        onChange={e => onUpdate(globalIdx, 'description', e.target.value)}
                        placeholder="Description"
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number" min="0" step={isLabor ? '0.5' : '1'}
                        className="w-full border border-slate-200 rounded px-2 py-1 text-xs text-right"
                        value={isLabor ? (item.estimatedHours ?? item.quantity) : item.quantity}
                        onChange={e => {
                          const v = parseFloat(e.target.value) || 0;
                          onUpdate(globalIdx, isLabor ? 'estimatedHours' : 'quantity', v);
                          onUpdate(globalIdx, 'quantity', v);
                        }}
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number" min="0"
                        className="w-full border border-slate-200 rounded px-2 py-1 text-xs text-right"
                        value={item.unitPrice}
                        onChange={e => onUpdate(globalIdx, 'unitPrice', parseFloat(e.target.value) || 0)}
                      />
                    </td>
                    <td className="px-2 py-1 text-right text-xs font-medium text-slate-700">
                      {item.total.toLocaleString('pt-AO', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-2 py-1">
                      <button onClick={() => onRemove(globalIdx)} className="text-red-400 hover:text-red-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Button size="sm" variant="outline" onClick={() => onAdd(isLabor)} className="text-xs">
          <Plus className="h-3.5 w-3.5 mr-1" /> Add {isLabor ? 'Labour' : 'Part'}
        </Button>
      </div>
    );
  };

  // ── Totals block ──────────────────────────────────────────────────────────

  const TotalsBlock = ({ subtotal, vatAmount, total }: { subtotal?: number; vatAmount?: number; total?: number }) => (
    <div className="border-t pt-3 space-y-1 text-sm text-right">
      <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{fmt(subtotal ?? 0)}</span></div>
      <div className="flex justify-between text-slate-600"><span>VAT (14%)</span><span>{fmt(vatAmount ?? 0)}</span></div>
      <div className="flex justify-between font-bold text-slate-900 text-base border-t pt-2 mt-1"><span>Total</span><span>{fmt(total ?? 0)}</span></div>
    </div>
  );

  // ── Helper functions for new views ─────────────────────────────────────────

  const getStatusColor = (status: string) => {
    const statusMap: Record<string, { bg: string; text: string }> = {
      'scheduled': { bg: 'bg-yellow-100', text: 'text-yellow-800' },
      'confirmed': { bg: 'bg-blue-100', text: 'text-blue-800' },
      'checked-in': { bg: 'bg-orange-100', text: 'text-orange-800' },
      'in-progress': { bg: 'bg-orange-100', text: 'text-orange-800' },
      'completed': { bg: 'bg-green-100', text: 'text-green-800' },
      'cancelled': { bg: 'bg-red-100', text: 'text-red-800' },
      'no-show': { bg: 'bg-gray-100', text: 'text-gray-800' },
    };
    return statusMap[status] || { bg: 'bg-gray-100', text: 'text-gray-800' };
  };

  const getDaysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

  const getFirstDayOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay();

  const getAppointmentCountByStatus = () => {
    const counts = { pending: 0, quotation: 0, inService: 0 };
    appointments.forEach(apt => {
      if (apt.status === AppointmentStatus.MARCACAO) counts.pending++;
      else if ([AppointmentStatus.ORCAMENTACAO, AppointmentStatus.ORCAMENTO_ACEITE].includes(apt.status as any)) counts.quotation++;
      else if ([AppointmentStatus.ORDEM_SERVICO, AppointmentStatus.TRABALHO_CONCLUIDO].includes(apt.status as any)) counts.inService++;
    });
    return counts;
  };

  const getAppointmentsForDate = (dateStr: string) => {
    return appointments.filter(apt => apt.date === dateStr);
  };

  const getFilteredListAppointments = () => {
    return appointments.filter(apt => {
      const statusMatch = listFilterStatus === 'all' || apt.status === listFilterStatus;
      const advisorMatch = listFilterAdvisor === 'all' || apt.serviceAdvisorName === listFilterAdvisor;
      const searchMatch = !listSearchTerm ||
        apt.customerName.toLowerCase().includes(listSearchTerm.toLowerCase()) ||
        apt.vehiclePlate.toLowerCase().includes(listSearchTerm.toLowerCase());
      const dateMatch = (!listDateFrom || apt.date >= listDateFrom) &&
        (!listDateTo || apt.date <= listDateTo);
      return statusMatch && advisorMatch && searchMatch && dateMatch;
    });
  };

  const statusCounts = getAppointmentCountByStatus();

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Calendar className="h-8 w-8 text-blue-600" />
            {t.aptTitle}
          </h2>
          <p className="text-slate-600 mt-2">{t.aptSubtitle}</p>
        </div>
        <Button onClick={() => { resetPicker(); setShowNewAppointmentDialog(true); }}>
            <Plus className="h-4 w-4 mr-2" />{t.aptNew}
          </Button>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setMainViewTab('calendar')}
          className={`px-4 py-3 font-medium border-b-2 transition ${
            mainViewTab === 'calendar'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          📅 Calendar
        </button>
        <button
          onClick={() => setMainViewTab('list')}
          className={`px-4 py-3 font-medium border-b-2 transition ${
            mainViewTab === 'list'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          📋 List
        </button>
        <button
          onClick={() => setMainViewTab('today')}
          className={`px-4 py-3 font-medium border-b-2 transition ${
            mainViewTab === 'today'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          🕐 Today
        </button>
        <button
          onClick={() => setMainViewTab('history')}
          className={`px-4 py-3 font-medium border-b-2 transition ${
            mainViewTab === 'history'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          📜 History
        </button>
      </div>

      {/* Calendar View */}
      {mainViewTab === 'calendar' && (
        <div className="grid grid-cols-3 gap-6">
          {/* Calendar Grid */}
          <div className="col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-blue-600" />
                    {calendarMonth.toLocaleDateString('pt-AO', { month: 'long', year: 'numeric' })}
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1))}
                    >
                      ← Prev
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCalendarMonth(new Date())}
                    >
                      Today
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1))}
                    >
                      Next →
                    </Button>
                  </div>
                </div>
                <CardDescription className="mt-2">
                  Pending: {statusCounts.pending} | Quotation: {statusCounts.quotation} | In Service: {statusCounts.inService}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Day headers */}
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="text-center font-semibold text-sm text-slate-600 py-2">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: getFirstDayOfMonth(calendarMonth) }, (_, i) => (
                    <div key={`empty-${i}`} className="aspect-square bg-slate-50 rounded-lg" />
                  ))}
                  {Array.from({ length: getDaysInMonth(calendarMonth) }, (_, i) => {
                    const day = i + 1;
                    const dateStr = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const dayApts = getAppointmentsForDate(dateStr);
                    const isToday = dateStr === today();
                    const isSelected = calendarSelectedDate === dateStr;

                    return (
                      <button
                        key={day}
                        onClick={() => setCalendarSelectedDate(dateStr)}
                        className={`aspect-square p-2 rounded-lg border-2 transition flex flex-col items-start justify-start text-sm font-medium cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50'
                            : isToday
                            ? 'border-yellow-300 bg-yellow-50'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span className={isToday ? 'text-yellow-700 font-bold' : 'text-slate-700'}>{day}</span>
                        <div className="flex gap-1 mt-1 flex-wrap">
                          {dayApts.slice(0, 3).map((apt, idx) => {
                            const colorMap: Record<AppointmentStatusType, string> = {
                              [AppointmentStatus.MARCACAO]: 'bg-blue-500',
                              [AppointmentStatus.RECEPCAO_CONFIRMADA]: 'bg-cyan-500',
                              [AppointmentStatus.ORCAMENTACAO]: 'bg-orange-500',
                              [AppointmentStatus.ORCAMENTO_ACEITE]: 'bg-amber-500',
                              [AppointmentStatus.ORDEM_SERVICO]: 'bg-purple-500',
                              [AppointmentStatus.TRABALHO_CONCLUIDO]: 'bg-indigo-500',
                              [AppointmentStatus.FATURADO]: 'bg-green-500',
                              [AppointmentStatus.PAGO]: 'bg-emerald-500',
                              [AppointmentStatus.CANCELADO]: 'bg-gray-500',
                            };
                            return (
                              <span
                                key={idx}
                                className={`h-1.5 w-1.5 rounded-full ${colorMap[apt.status]}`}
                              />
                            );
                          })}
                          {dayApts.length > 3 && (
                            <span className="text-xs text-slate-500">+{dayApts.length - 3}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Side Panel */}
          <div>
            {calendarSelectedDate ? (
              <Card className="sticky top-0">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                      {new Date(calendarSelectedDate + 'T12:00:00').toLocaleDateString('pt-AO', { weekday: 'short', day: 'numeric', month: 'short' })}
                    </CardTitle>
                    <button
                      onClick={() => setCalendarSelectedDate(null)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
                  {getAppointmentsForDate(calendarSelectedDate).length === 0 ? (
                    <div className="text-center py-6 text-slate-400">
                      <Calendar className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No appointments</p>
                    </div>
                  ) : (
                    getAppointmentsForDate(calendarSelectedDate).map(apt => (
                      <button
                        key={apt.id}
                        onClick={() => {
                          setSelectedAppointmentDetail(apt);
                          setShowAppointmentDetailModal(true);
                        }}
                        className="w-full text-left p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-xs font-semibold text-blue-600">{apt.appointmentNumber}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${getStatusColor(apt.status).bg} ${getStatusColor(apt.status).text}`}>
                            {apt.status}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{apt.time} • {apt.customerName}</p>
                        <p className="text-xs text-slate-600 mt-1">{apt.vehiclePlate}</p>
                        <p className="text-xs text-slate-600">{apt.serviceType}</p>
                      </button>
                    ))
                  )}
                  <Button
                    onClick={() => {
                      resetPicker();
                      setNewAppointment(prev => ({ ...prev, date: calendarSelectedDate }));
                      setShowNewAppointmentDialog(true);
                    }}
                    className="w-full mt-4"
                    size="sm"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    New Appointment
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="bg-slate-50">
                <CardContent className="p-6 text-center text-slate-400">
                  <Calendar className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>Select a date to view appointments</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* List View */}
      {mainViewTab === 'list' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Table2 className="h-5 w-5 text-blue-600" />
              Appointments List
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Filters */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 p-4 bg-slate-50 rounded-lg">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Search</label>
                <input
                  type="text"
                  placeholder="Customer or plate..."
                  value={listSearchTerm}
                  onChange={e => setListSearchTerm(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Status</label>
                <select
                  value={listFilterStatus}
                  onChange={e => setListFilterStatus(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="all">All</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Advisor</label>
                <select
                  value={listFilterAdvisor}
                  onChange={e => setListFilterAdvisor(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="all">All</option>
                  {advisors.map(adv => (
                    <option key={adv.id} value={adv.name}>{adv.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">From</label>
                <input
                  type="date"
                  value={listDateFrom}
                  onChange={e => setListDateFrom(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">To</label>
                <input
                  type="date"
                  value={listDateTo}
                  onChange={e => setListDateTo(e.target.value)}
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Ref</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Date & Time</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Customer</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Vehicle</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Service</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Advisor</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Technician</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Status</th>
                    <th className="text-right px-4 py-3 font-semibold text-slate-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {getFilteredListAppointments().length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8 text-slate-400">
                        No appointments found
                      </td>
                    </tr>
                  ) : (
                    getFilteredListAppointments().map(apt => (
                      <tr key={apt.id} className="hover:bg-slate-50 transition">
                        <td className="px-4 py-3 font-mono font-semibold text-blue-600">{apt.appointmentNumber}</td>
                        <td className="px-4 py-3 text-slate-700">{new Date(typeof apt.date === 'string' && !apt.date.includes('T') ? apt.date + 'T12:00:00' : apt.date).toLocaleDateString('pt-AO')} {apt.time}</td>
                        <td className="px-4 py-3 text-slate-700">{apt.customerName}</td>
                        <td className="px-4 py-3 text-slate-700 font-mono text-sm">{apt.vehiclePlate}</td>
                        <td className="px-4 py-3 text-slate-700">{apt.serviceType}</td>
                        <td className="px-4 py-3 text-slate-700">{apt.serviceAdvisorName || '-'}</td>
                        <td className="px-4 py-3 text-slate-700">{apt.assignedTechnicianName || '-'}</td>
                        <td className="px-4 py-3">
                          {getStatusBadge(apt.status)}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {(apt.status === AppointmentStatus.MARCACAO) && (
                            <>
                              <Button
                                size="sm"
                                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={() => {
                                  setDefectMarkingApt(apt);
                                  setShowDefectMarking(true);
                                }}
                              >
                                Confirmar Recepção
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs text-red-600"
                                onClick={() => {
                                  if (confirm(`Confirma o cancelamento?`)) {
                                    cancelAppointment(apt);
                                  }
                                }}
                              >
                                Cancelar
                              </Button>
                            </>
                          )}
                          {(apt.status === AppointmentStatus.RECEPCAO_CONFIRMADA) && (
                            <Button
                              size="sm"
                              className="text-xs bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                              onClick={() => handleCompleteReception(apt)}
                              disabled={isCompleting && completingAptId === apt.id}
                            >
                              {isCompleting && completingAptId === apt.id ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                  Processando...
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                  Concluir Recepção
                                </>
                              )}
                            </Button>
                          )}
                          {(apt.status === AppointmentStatus.ORCAMENTO_ACEITE) && (
                            <Button
                              size="sm"
                              className="text-xs bg-purple-600 hover:bg-purple-700 text-white"
                              onClick={() => handleCreateJob(apt)}
                            >
                              <Plus className="h-4 w-4 mr-1" />
                              Criar Ordem
                            </Button>
                          )}
                          {(apt.status === AppointmentStatus.ORDEM_SERVICO) && (
                            <Button
                              size="sm"
                              className="text-xs bg-red-600 hover:bg-red-700 text-white"
                              onClick={() => handleTerminateWork(apt)}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Terminar
                            </Button>
                          )}
                          {(apt.status === AppointmentStatus.TRABALHO_CONCLUIDO) && (
                            <Button
                              size="sm"
                              className="text-xs bg-green-600 hover:bg-green-700 text-white"
                              onClick={() => handleIssueInvoice(apt)}
                            >
                              <FileText className="h-4 w-4 mr-1" />
                              Fatura
                            </Button>
                          )}
                          {(apt.status === AppointmentStatus.FATURADO) && (
                            <Button
                              size="sm"
                              className="text-xs bg-teal-600 hover:bg-teal-700 text-white"
                              onClick={() => {
                                setPaymentApt(apt);
                                setShowPaymentDialog(true);
                              }}
                            >
                              <Receipt className="h-4 w-4 mr-1" />
                              Pagamento
                            </Button>
                          )}
                          {([AppointmentStatus.ORDEM_SERVICO, AppointmentStatus.TRABALHO_CONCLUIDO, AppointmentStatus.FATURADO, AppointmentStatus.PAGO].includes(apt.status as any)) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs"
                              onClick={() => {
                                setSelectedAppointmentDetail(apt);
                                setShowAppointmentDetailModal(true);
                              }}
                            >
                              View
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Today's Appointments & Workshop Diary */}
      {mainViewTab === 'today' && (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-blue-600" />
                {todayViewMode === 'diary'
                  ? `Workshop Diary — Week of ${new Date(diaryWeekStart + 'T12:00:00').toLocaleDateString('pt-AO', { day: 'numeric', month: 'short' })}`
                  : `Today — ${new Date(todayStr + 'T12:00:00').toLocaleDateString('pt-AO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`
                }
              </CardTitle>
              <CardDescription>
                {todayViewMode === 'diary' ? 'Weekly schedule grid' : `${todayApts.length} appointment${todayApts.length !== 1 ? 's' : ''} scheduled`}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={todayViewMode === 'list' ? 'default' : 'outline'}
                onClick={() => setTodayViewMode('list')}
              >
                List
              </Button>
              <Button
                size="sm"
                variant={todayViewMode === 'diary' ? 'default' : 'outline'}
                onClick={() => setTodayViewMode('diary')}
              >
                Diary
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {todayViewMode === 'diary' ? (
            // ── Workshop Diary Grid ──
            <div className="overflow-x-auto">
              <div className="min-w-max">
                {/* Technician columns header */}
                <div className="flex gap-0 border-b border-slate-300">
                  <div className="w-24 pb-2 font-semibold text-sm text-slate-700 border-r border-slate-300">Time</div>
                  {techLoading ? (
                    <div className="w-40 pb-2 text-sm text-slate-500 px-2">Loading technicians...</div>
                  ) : technicians.length === 0 ? (
                    <div className="w-40 pb-2 text-sm text-red-500 px-2">No technicians available</div>
                  ) : (
                    technicians.map(tech => (
                      <div key={tech.id} className="w-40 pb-2 font-semibold text-sm text-slate-700 border-r border-slate-300 px-2 text-center">
                        {tech.name}
                      </div>
                    ))
                  )}
                  <div className="w-40 pb-2 font-semibold text-sm text-slate-700 px-2 text-center">Unassigned</div>
                </div>
                {/* Time slots */}
                {Array.from({ length: 23 }, (_, i) => {
                  const hour = 7 + i;
                  const slotStart = `${String(hour).padStart(2, '0')}:00`;
                  return (
                    <div key={hour} className="flex gap-0 border-b border-slate-200 hover:bg-blue-50">
                      <div className="w-24 py-8 text-xs text-slate-600 border-r border-slate-300 px-2 font-mono">{slotStart}</div>
                      {techLoading ? (
                        <div className="w-40 py-8 text-xs text-slate-500 px-2">Loading...</div>
                      ) : (
                        technicians.map(tech => {
                          const techApts = appointments.filter(apt =>
                            apt.assignedTechnicianName === tech.name &&
                            apt.date === diaryWeekStart &&
                            parseInt(apt.time.split(':')[0]) <= hour &&
                            parseInt(apt.time.split(':')[0]) + apt.duration > hour
                          );
                        return (
                          <div
                            key={tech.id}
                            className="w-40 py-2 border-r border-slate-300 px-2 relative"
                            style={{ height: '32px' }}
                          >
                            {techApts.map(apt => (
                              <div
                                key={apt.id}
                                className="text-xs bg-blue-200 p-1 rounded border border-blue-400 cursor-pointer hover:bg-blue-300"
                                onClick={() => setActiveJobApt(apt)}
                              >
                                {apt.customerName.split(' ')[0]}
                              </div>
                            ))}
                          </div>
                        );
                        })
                      )}
                      <div className="w-40 py-2 px-2 relative" style={{ height: '32px' }}>
                        {appointments
                          .filter(apt =>
                            !apt.assignedTechnicianName &&
                            apt.date === diaryWeekStart &&
                            parseInt(apt.time.split(':')[0]) <= hour &&
                            parseInt(apt.time.split(':')[0]) + apt.duration > hour
                          )
                          .map(apt => (
                            <div
                              key={apt.id}
                              className="text-xs bg-gray-200 p-1 rounded border border-gray-400 cursor-pointer hover:bg-gray-300"
                              onClick={() => setActiveJobApt(apt)}
                            >
                              {apt.customerName.split(' ')[0]}
                            </div>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            // ── List View ──
            todayApts.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>No appointments scheduled for today</p>
              </div>
            ) : (
              todayApts.map(apt => {
              const jobCard = jobCards[apt.id];
              const quotation = quotations[apt.id];
              return (
                <Card key={apt.id} className="border-slate-200">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-3 flex-wrap">
                          <span className="font-mono font-semibold text-blue-600">{apt.appointmentNumber}</span>
                          {getStatusBadge(apt.status)}
                          {jobCard && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-orange-100 text-orange-700 font-medium">
                              <Wrench className="h-3 w-3" />{jobCard.jobNumber}
                            </span>
                          )}
                          {apt.walkAroundInspectionId && !jobCard && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-teal-100 text-teal-700 font-medium">
                              <ClipboardList className="h-3 w-3" />Walk Around Done
                            </span>
                          )}
                          {quotation && (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                              quotation.status === 'approved' ? 'bg-green-100 text-green-700' :
                              quotation.status === 'sent'     ? 'bg-blue-100 text-blue-700' :
                              'bg-slate-100 text-slate-600'
                            }`}>
                              <FileText className="h-3 w-3" />{quotation.quotationNumber} · {quotation.status}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="flex items-center gap-2 text-slate-600 mb-2">
                              <Calendar className="h-4 w-4" />
                              <span className="font-semibold">{apt.time}</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-600">
                              <Clock className="h-4 w-4" />
                              <span>{t.aptDuration}: {apt.duration}h</span>
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 text-slate-600 mb-2">
                              <User className="h-4 w-4" />
                              <span className="font-semibold">{apt.customerName}</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-600 mb-1">
                              <Phone className="h-4 w-4" />
                              <span className="text-xs">{apt.customerPhone}</span>
                            </div>
                            {apt.customerEmail && (
                              <div className="flex items-center gap-2 text-slate-600">
                                <Mail className="h-4 w-4" />
                                <span className="text-xs">{apt.customerEmail}</span>
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 text-slate-600 mb-2">
                              <Car className="h-4 w-4" />
                              <span className="font-semibold">{apt.vehicleMake} {apt.vehicleModel}</span>
                            </div>
                            <div className="text-xs text-slate-600 mb-1">Plate: {apt.vehiclePlate}</div>
                            <div className="text-xs text-slate-600">Service: {apt.serviceType}</div>
                          </div>
                        </div>
                        {apt.description && (
                          <div className="mt-3 p-2 bg-slate-50 rounded text-sm text-slate-700">{apt.description}</div>
                        )}
                        <div className="mt-3 flex items-center gap-4 text-sm flex-wrap">
                          {apt.assignedTechnicianName && (
                            <span className="text-slate-600">{t.technician}: <strong>{apt.assignedTechnicianName}</strong></span>
                          )}
                          {apt.bayNumber && (
                            <span className="text-slate-600">{t.aptBay}: <strong>{apt.bayNumber}</strong></span>
                          )}
                          {apt.estimatedCost && (
                            <span className="text-green-600">{t.amount}: <strong>{fmt(apt.estimatedCost)}</strong></span>
                          )}
                          {jobCard && (
                            <span className="text-orange-600">{t.total}: <strong>{fmt(jobCard.total)}</strong></span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        {(apt.status === AppointmentStatus.MARCACAO) && (
                          <>
                            <Button onClick={() => {
                              setDefectMarkingApt(apt);
                              setShowDefectMarking(true);
                            }} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                              <CheckCircle className="h-4 w-4 mr-1" />Confirmar Recepção
                            </Button>
                            <Button onClick={() => handleRebook(apt)} size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                              <Calendar className="h-4 w-4 mr-1" />Rebook
                            </Button>
                            <Button onClick={() => {
                              if (confirm(`Confirma o cancelamento da marcação?`)) {
                                cancelAppointment(apt);
                              }
                            }} size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50">
                              <XCircle className="h-4 w-4 mr-1" />Cancelar
                            </Button>
                          </>
                        )}
                        {(apt.status === AppointmentStatus.RECEPCAO_CONFIRMADA) && (
                          <>
                            <Button
                              onClick={() => handleCompleteReception(apt)}
                              size="sm"
                              className="bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                              disabled={isCompleting && completingAptId === apt.id}
                            >
                              {isCompleting && completingAptId === apt.id ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                  Processando...
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                  Concluir Recepção
                                </>
                              )}
                            </Button>
                            <Button onClick={() => handleRebook(apt)} size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                              <Calendar className="h-4 w-4 mr-1" />Rebook
                            </Button>
                          </>
                        )}
                        {(apt.status === AppointmentStatus.ORCAMENTO_ACEITE) && (
                          <>
                            <Button onClick={() => handleCreateJob(apt)} size="sm" className="bg-purple-600 hover:bg-purple-700 text-white">
                              <Plus className="h-4 w-4 mr-1" />Criar Ordem de Serviço
                            </Button>
                            <Button onClick={() => handleRebook(apt)} size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                              <Calendar className="h-4 w-4 mr-1" />Rebook
                            </Button>
                          </>
                        )}
                        {(apt.status === AppointmentStatus.ORDEM_SERVICO) && (
                          <>
                            <Button onClick={() => handleTerminateWork(apt)} size="sm" className="bg-red-600 hover:bg-red-700 text-white">
                              <CheckCircle className="h-4 w-4 mr-1" />Terminar o Trabalho
                            </Button>
                            <Button onClick={() => handleRebook(apt)} size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                              <Calendar className="h-4 w-4 mr-1" />Rebook
                            </Button>
                          </>
                        )}
                        {(apt.status === AppointmentStatus.TRABALHO_CONCLUIDO) && (
                          <>
                            <Button onClick={() => handleIssueInvoice(apt)} size="sm" className="bg-green-600 hover:bg-green-700 text-white">
                              <FileText className="h-4 w-4 mr-1" />Emitir Fatura
                            </Button>
                            <Button onClick={() => handleRebook(apt)} size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                              <Calendar className="h-4 w-4 mr-1" />Rebook
                            </Button>
                          </>
                        )}
                        {(apt.status === AppointmentStatus.FATURADO) && (
                          <>
                            <Button onClick={() => {
                              setPaymentApt(apt);
                              setShowPaymentDialog(true);
                            }} size="sm" className="bg-teal-600 hover:bg-teal-700 text-white">
                              <Receipt className="h-4 w-4 mr-1" />Processar Pagamento
                            </Button>
                            <Button onClick={() => handleRebook(apt)} size="sm" variant="outline" className="text-blue-600 border-blue-200 hover:bg-blue-50">
                              <Calendar className="h-4 w-4 mr-1" />Rebook
                            </Button>
                          </>
                        )}
                        {apt.walkAroundInspectionId && !jobCards[apt.id] && (
                          <Button onClick={() => openQuotation(apt)} size="sm" variant="outline" className="text-purple-600 border-purple-200 hover:bg-purple-50">
                            <FileText className="h-4 w-4 mr-1" />{t.aptQuotation}
                          </Button>
                        )}
                        {jobCards[apt.id] && (
                          <Button onClick={() => openJobCard(apt)} size="sm" className="bg-orange-600 hover:bg-orange-700 text-white">
                            <Wrench className="h-4 w-4 mr-1" />
                            {t.aptJobCard}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
            )
          )}
        </CardContent>
      </Card>
      )}

      {/* Appointment History */}
      {mainViewTab === 'history' && (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LayoutList className="h-5 w-5 text-blue-600" />
            Appointment History
          </CardTitle>
          <CardDescription>
            Historical appointments and records
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing history section placeholder - will be filled from existing code */}
          <div className="text-sm text-slate-600 p-8 text-center">
            History view - rendering in progress...
          </div>
        </CardContent>
      </Card>
      )}

      {/* ── Appointment Detail Modal ──────────────────────────────────────────── */}
      <Dialog open={showAppointmentDetailModal} onOpenChange={setShowAppointmentDetailModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              Appointment — {selectedAppointmentDetail?.appointmentNumber}
            </DialogTitle>
          </DialogHeader>

          {selectedAppointmentDetail && (
            <div className="space-y-5">
              {/* Status and metadata */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg text-sm">
                <div>
                  <p className="text-slate-500 text-xs mb-1">Status</p>
                  <span className={`inline-block px-2 py-1 text-xs rounded-full ${getStatusColor(selectedAppointmentDetail.status).bg} ${getStatusColor(selectedAppointmentDetail.status).text}`}>
                    {selectedAppointmentDetail.status}
                  </span>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">Date & Time</p>
                  <p className="font-semibold">{new Date(selectedAppointmentDetail.date + 'T12:00:00').toLocaleDateString('pt-AO')} at {selectedAppointmentDetail.time}</p>
                </div>
              </div>

              {/* Customer & Vehicle */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-slate-500 text-xs mb-1">Customer</p>
                  <p className="font-semibold text-slate-900">{selectedAppointmentDetail.customerName}</p>
                  <p className="text-sm text-slate-600">{selectedAppointmentDetail.customerPhone}</p>
                  {selectedAppointmentDetail.customerEmail && <p className="text-sm text-slate-600">{selectedAppointmentDetail.customerEmail}</p>}
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">Vehicle</p>
                  <p className="font-semibold text-slate-900">{selectedAppointmentDetail.vehicleMake} {selectedAppointmentDetail.vehicleModel}</p>
                  <p className="text-sm text-slate-600 font-mono">{selectedAppointmentDetail.vehiclePlate}</p>
                </div>
              </div>

              {/* Service details */}
              <div>
                <p className="text-slate-500 text-xs mb-1">Service Type</p>
                <p className="font-semibold text-slate-900">{selectedAppointmentDetail.serviceType}</p>
              </div>

              {/* Description */}
              {selectedAppointmentDetail.description && (
                <div>
                  <p className="text-slate-500 text-xs mb-1">Reported Issue</p>
                  <p className="text-slate-700 bg-slate-50 p-3 rounded-lg text-sm">{selectedAppointmentDetail.description}</p>
                </div>
              )}

              {/* Notes */}
              {selectedAppointmentDetail.notes && (
                <div>
                  <p className="text-slate-500 text-xs mb-1">Notes</p>
                  <p className="text-slate-700 bg-slate-50 p-3 rounded-lg text-sm">{selectedAppointmentDetail.notes}</p>
                </div>
              )}

              {/* Assignment details */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-slate-500 text-xs mb-1">Assigned Technician</p>
                  <p className="text-slate-900 font-semibold">{selectedAppointmentDetail.assignedTechnicianName || 'Not assigned'}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">Service Advisor</p>
                  <p className="text-slate-900 font-semibold">{selectedAppointmentDetail.serviceAdvisorName || 'Not assigned'}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t justify-between">
                <Button
                  variant="outline"
                  onClick={() => {
                    generateAppointmentSlipPDF({
                      appointmentNumber: selectedAppointmentDetail.appointmentNumber,
                      date: selectedAppointmentDetail.date,
                      time: selectedAppointmentDetail.time,
                      customerName: selectedAppointmentDetail.customerName,
                      customerPhone: selectedAppointmentDetail.customerPhone,
                      vehicleMake: selectedAppointmentDetail.vehicleMake,
                      vehicleModel: selectedAppointmentDetail.vehicleModel,
                      vehiclePlate: selectedAppointmentDetail.vehiclePlate,
                      serviceAdvisorName: selectedAppointmentDetail.serviceAdvisorName,
                      assignedTechnicianName: selectedAppointmentDetail.assignedTechnicianName,
                      serviceType: selectedAppointmentDetail.serviceType,
                      description: selectedAppointmentDetail.description,
                      notes: selectedAppointmentDetail.notes,
                    });
                  }}
                  className="text-green-600 border-green-200"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Print Slip
                </Button>
                <Button
                  onClick={() => {
                    setReceptionApt(selectedAppointmentDetail);
                    setShowReceptionSheet(true);
                    setShowAppointmentDetailModal(false);
                  }}
                  className="bg-teal-600 hover:bg-teal-700 text-white"
                >
                  <Car className="h-4 w-4 mr-2" />
                  Vehicle Reception
                </Button>
                <div className="flex gap-2">
                  {selectedAppointmentDetail.status === AppointmentStatus.RECEPCAO_CONFIRMADA && (
                    <Button
                      onClick={() => handleCompleteReception(selectedAppointmentDetail)}
                      className="bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                      disabled={isCompleting && completingAptId === selectedAppointmentDetail.id}
                    >
                      {isCompleting && completingAptId === selectedAppointmentDetail.id ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Processando...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Concluir Recepção
                        </>
                      )}
                    </Button>
                  )}
                  {(selectedAppointmentDetail.status === 'ORCAMENTO_ACEITE') && (
                    <Button
                      onClick={() => handleCreateJob(selectedAppointmentDetail)}
                      className="bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Criar Ordem de Serviço
                    </Button>
                  )}
                  {(selectedAppointmentDetail.status === AppointmentStatus.ORDEM_SERVICO) && (
                    <Button
                      onClick={() => handleTerminateWork(selectedAppointmentDetail)}
                      className="bg-red-600 hover:bg-red-700 text-white"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Terminar o Trabalho
                    </Button>
                  )}
                  {(selectedAppointmentDetail.status === AppointmentStatus.TRABALHO_CONCLUIDO) && (
                    <Button
                      onClick={() => handleIssueInvoice(selectedAppointmentDetail)}
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Emitir Fatura
                    </Button>
                  )}
                  {(selectedAppointmentDetail.status === AppointmentStatus.FATURADO) && (
                    <Button
                      onClick={() => {
                        setPaymentApt(selectedAppointmentDetail);
                        setShowPaymentDialog(true);
                      }}
                      className="bg-teal-600 hover:bg-teal-700 text-white"
                    >
                      <Receipt className="h-4 w-4 mr-2" />
                      Processar Pagamento
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => setShowAppointmentDetailModal(false)}>
                    Close
                  </Button>
                  {selectedAppointmentDetail.status === AppointmentStatus.ORDEM_SERVICO && !selectedAppointmentDetail.jobCardId && (
                    <Button
                      onClick={() => {
                        setActiveJobApt(selectedAppointmentDetail);
                        setShowJobCardDialog(true);
                        setShowAppointmentDetailModal(false);
                      }}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Create Job Card
                    </Button>
                  )}
                  {selectedAppointmentDetail.jobCardId && (
                    <Button
                      onClick={() => {
                        const jobCard = jobCards[selectedAppointmentDetail!.id];
                        if (jobCard) {
                          setEditingJob(jobCard);
                          setActiveJobApt(selectedAppointmentDetail);
                          setShowJobCardDialog(true);
                          setShowAppointmentDetailModal(false);
                        }
                      }}
                    >
                      <Wrench className="h-4 w-4 mr-2" />
                      View Job Card
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Job Card Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={showJobCardDialog} onOpenChange={setShowJobCardDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-orange-600" />
              Job Card — {editingJob?.jobNumber}
            </DialogTitle>
          </DialogHeader>

          {editingJob && activeJobApt && (
            <div className="space-y-5">
              {/* Vehicle / Customer info */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg text-sm">
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.customer}</p>
                  <p className="font-semibold">{activeJobApt.customerName}</p>
                  <p className="text-slate-600">{activeJobApt.customerPhone}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.vehicle}</p>
                  <p className="font-semibold">{activeJobApt.vehicleMake} {activeJobApt.vehicleModel}</p>
                  <p className="font-mono text-slate-600">{activeJobApt.vehiclePlate}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.technician}</p>
                  <p className="font-semibold">{activeJobApt.assignedTechnicianName || '—'}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.date}</p>
                  <p className="font-semibold">{editingJob.startDate}</p>
                </div>
              </div>

              {/* Labour */}
              <div>
                <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-orange-500" />{t.aptLabour}
                </h3>
                <ItemsTable
                  items={editingJob.items}
                  onAdd={addJobItem}
                  onUpdate={updateJobItem}
                  onRemove={removeJobItem}
                  isLabor={true}
                />
              </div>

              {/* Parts */}
              <div>
                <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-2">
                  <Car className="h-4 w-4 text-blue-500" />{t.aptParts}
                </h3>
                <ItemsTable
                  items={editingJob.items}
                  onAdd={addJobItem}
                  onUpdate={updateJobItem}
                  onRemove={removeJobItem}
                  isLabor={false}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1">Notes</label>
                <textarea
                  value={editingJob.notes || ''}
                  onChange={e => setEditingJob(prev => prev ? { ...prev, notes: e.target.value } : prev)}
                  rows={2}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              {/* Totals */}
              <TotalsBlock subtotal={editingJob.subtotal} vatAmount={editingJob.vatAmount} total={editingJob.total} />

              {/* Actions */}
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button variant="outline" onClick={() => setShowJobCardDialog(false)}>{t.cancel}</Button>
                <Button variant="outline" onClick={saveJobCard}>
                  {t.aptJobCard}
                </Button>
                <Button
                  onClick={generateInvoice}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  disabled={editingJob.items.length === 0}
                >
                  <Receipt className="h-4 w-4 mr-2" />{t.aptCloseJob}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Quotation Dialog ────────────────────────────────────────────────── */}
      <Dialog open={showQuotationDialog} onOpenChange={setShowQuotationDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-purple-600" />
              Quotation — {editingQuotation?.quotationNumber}
              {editingQuotation && (
                <span className={`ml-2 text-xs px-2 py-0.5 rounded-full font-normal ${
                  editingQuotation.status === 'approved' ? 'bg-green-100 text-green-700' :
                  editingQuotation.status === 'sent'     ? 'bg-blue-100 text-blue-700' :
                  'bg-slate-100 text-slate-600'
                }`}>{editingQuotation.status}</span>
              )}
            </DialogTitle>
          </DialogHeader>

          {editingQuotation && activeQuotationApt && (
            <div className="space-y-5">
              {/* Vehicle / Customer */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg text-sm">
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.customer}</p>
                  <p className="font-semibold">{activeQuotationApt.customerName}</p>
                  <p className="text-slate-600">{activeQuotationApt.customerPhone}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.vehicle}</p>
                  <p className="font-semibold">{activeQuotationApt.vehicleMake} {activeQuotationApt.vehicleModel}</p>
                  <p className="font-mono text-slate-600">{activeQuotationApt.vehiclePlate}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.quoValidUntil}</p>
                  <input
                    type="date"
                    value={editingQuotation.validUntil}
                    onChange={e => setEditingQuotation(prev => prev ? { ...prev, validUntil: e.target.value } : prev)}
                    className="border border-slate-200 rounded px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <p className="text-slate-500 text-xs mb-1">{t.date}</p>
                  <p className="font-semibold">{editingQuotation.date}</p>
                </div>
              </div>

              {/* Parts & Labour Items */}
              <div>
                <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                  <h3 className="font-semibold text-slate-900">Parts &amp; Labour</h3>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-blue-300 text-blue-700 hover:bg-blue-50"
                      onClick={() => setShowQuotationPartsPicker(true)}
                      disabled={parts.length === 0}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Parts
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-orange-300 text-orange-700 hover:bg-orange-50"
                      onClick={() => setShowQuotationLabourPicker(true)}
                      disabled={maintenancePacks.filter(p => p.isActive).length === 0}
                    >
                      <Wrench className="h-4 w-4 mr-1" />
                      Add Labour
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
                        <th className="px-3 py-2 text-right w-32">Unit Price</th>
                        <th className="px-3 py-2 text-right w-32">Total</th>
                        <th className="px-3 py-2 w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {editingQuotation.items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">
                            No items yet — add parts or labour above
                          </td>
                        </tr>
                      ) : (
                        editingQuotation.items.map((item, idx) => (
                          <tr key={item.id} className="border-b">
                            <td className="px-3 py-2">{item.description}</td>
                            <td className="px-3 py-2 text-center">
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${item.isLabor ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                                {item.isLabor ? 'Labour' : 'Part'}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right">{item.quantity ?? 0}</td>
                            <td className="px-3 py-2 text-right">{fmt(item.unitPrice ?? 0)}</td>
                            <td className="px-3 py-2 text-right font-medium">{fmt(item.total ?? 0)}</td>
                            <td className="px-3 py-2 text-center">
                              <button
                                onClick={() => removeQuotationItem(idx)}
                                className="text-red-400 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1">Notes</label>
                <textarea
                  value={editingQuotation.notes || ''}
                  onChange={e => setEditingQuotation(prev => prev ? { ...prev, notes: e.target.value } : prev)}
                  rows={2}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              {/* Totals */}
              <TotalsBlock subtotal={editingQuotation.subtotal} vatAmount={editingQuotation.vatAmount} total={editingQuotation.total} />

              {/* Actions */}
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button variant="outline" onClick={() => setShowQuotationDialog(false)}>{t.cancel}</Button>
                <Button variant="outline" onClick={() => saveQuotation('draft')}>{t.quoSaveDraft}</Button>
                <Button
                  variant="outline"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                  onClick={() => saveQuotation('sent')}
                  disabled={editingQuotation.items.length === 0}
                >
                  <Download className="h-4 w-4 mr-2" />{t.aptSendQuotation}
                </Button>
                <Button
                  className="bg-green-600 hover:bg-green-700 text-white"
                  onClick={() => saveQuotation('approved')}
                  disabled={editingQuotation.items.length === 0}
                >
                  <CheckCircle className="h-4 w-4 mr-2" />{t.approve}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Quotation Parts & Labour Pickers */}
      <LabourPickerDialog
        open={showQuotationLabourPicker}
        onClose={() => setShowQuotationLabourPicker(false)}
        packs={maintenancePacks.filter(p => p.isActive)}
        onAdd={items => addQuotationItemsFromPicker(items)}
      />
      <PartsPickerDialog
        open={showQuotationPartsPicker}
        onClose={() => setShowQuotationPartsPicker(false)}
        parts={parts}
        onAdd={items => addQuotationItemsFromPicker(items)}
      />

      {/* ── New Appointment Dialog ──────────────────────────────────────────── */}
      <Dialog open={showNewAppointmentDialog} onOpenChange={setShowNewAppointmentDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t.aptNew}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Date & Time */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Date *</label>
                <input type="date" value={newAppointment.date}
                  min={today()}
                  onChange={e => {
                    setNewAppointment(p => ({ ...p, date: e.target.value }));
                    onAppointmentErrorChange?.(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Time *</label>
                <select value={newAppointment.time}
                  onChange={e => {
                    setNewAppointment(p => ({ ...p, time: e.target.value }));
                    onAppointmentErrorChange?.(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm">
                  {TIME_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Duration (minutes) *
                  <span className="text-xs text-slate-500 ml-1">(30-480)</span>
                </label>
                <input type="number" min="30" max="480" step="15" value={newAppointment.duration || 60}
                  onChange={e => {
                    const val = parseInt(e.target.value, 10);
                    setNewAppointment(p => ({ ...p, duration: isNaN(val) ? 60 : val }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm" />
              </div>
            </div>

            {/* Customer picker */}
            <div>
              <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <User className="h-4 w-4 text-slate-500" />Customer
              </h3>

              {pickedCustomer ? (
                <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div>
                    <p className="font-semibold text-slate-900">{fullName(pickedCustomer)}</p>
                    <p className="text-sm text-slate-600">{pickedCustomer.phone} · {pickedCustomer.email}</p>
                    {pickedCustomer.company && <p className="text-xs text-slate-500">{pickedCustomer.company}</p>}
                  </div>
                  <button onClick={() => { setPickedCustomer(null); setPickedVehicle(null); setCustomerSearch(''); }} className="text-xs text-slate-400 hover:text-red-500 ml-4">Change</button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search customer by name, phone or company..."
                      value={customerSearch}
                      onChange={e => { setCustomerSearch(e.target.value); setShowCreateCustomer(false); }}
                      className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm"
                      autoComplete="off"
                    />
                  </div>
                  {customerSearch.length > 0 && (
                    <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                      {filteredCustomers.length > 0 ? (
                        filteredCustomers.map(c => (
                          <button key={c.id} onClick={() => pickCustomer(c)}
                            className="w-full text-left px-4 py-2.5 hover:bg-orange-50 transition-colors border-b border-slate-100 last:border-0">
                            <p className="font-medium text-slate-900 text-sm">{fullName(c)}</p>
                            <p className="text-xs text-slate-500">{c.phone}{c.company ? ` · ${c.company}` : ''}</p>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-sm text-slate-500">No customers found.</div>
                      )}
                      <button
                        onClick={() => setShowCreateCustomer(true)}
                        className="w-full text-left px-4 py-2.5 text-orange-600 hover:bg-orange-50 border-t border-slate-200 text-sm font-medium flex items-center gap-2">
                        <Plus className="h-4 w-4" />Create new customer
                      </button>
                    </div>
                  )}
                  {customerSearch.length === 0 && (
                    <button onClick={() => setShowCreateCustomer(true)}
                      className="text-sm text-orange-600 hover:underline flex items-center gap-1">
                      <Plus className="h-3.5 w-3.5" />Create new customer
                    </button>
                  )}
                  {showCreateCustomer && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                      <p className="text-sm font-semibold text-slate-700">New Customer</p>
                      <div className="grid grid-cols-2 gap-3">
                        <input placeholder="First name *" value={newCustomerForm.firstName}
                          onChange={e => setNewCustomerForm(p => ({ ...p, firstName: e.target.value }))}
                          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                        <input placeholder="Last name *" value={newCustomerForm.lastName}
                          onChange={e => setNewCustomerForm(p => ({ ...p, lastName: e.target.value }))}
                          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                        <input placeholder="Phone *" value={newCustomerForm.phone}
                          onChange={e => setNewCustomerForm(p => ({ ...p, phone: e.target.value }))}
                          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                        <input placeholder="Email" value={newCustomerForm.email}
                          onChange={e => setNewCustomerForm(p => ({ ...p, email: e.target.value }))}
                          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="outline" onClick={() => setShowCreateCustomer(false)}>Cancel</Button>
                        <Button size="sm" onClick={createCustomer}
                          disabled={!newCustomerForm.firstName || !newCustomerForm.lastName || !newCustomerForm.phone}>
                          Save & Select
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Vehicle picker — only shown after customer is selected */}
            {pickedCustomer && (
              <div>
                <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                  <Car className="h-4 w-4 text-slate-500" />Vehicle
                </h3>

                {pickedVehicle ? (
                  <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                    <div>
                      <p className="font-semibold text-slate-900">{pickedVehicle.make} {pickedVehicle.model} ({pickedVehicle.year})</p>
                      <p className="font-mono text-sm text-slate-600">{pickedVehicle.plate}</p>
                    </div>
                    <button onClick={() => setPickedVehicle(null)} className="text-xs text-slate-400 hover:text-red-500 ml-4">Change</button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {customerVehicles.length > 0 ? (
                      <div className="border border-slate-200 rounded-lg overflow-hidden">
                        {customerVehicles.map(v => (
                          <button key={v.id} onClick={() => pickVehicle(v)}
                            className="w-full text-left px-4 py-2.5 hover:bg-orange-50 transition-colors border-b border-slate-100 last:border-0 flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm text-slate-900">{v.make} {v.model} ({v.year})</p>
                              <p className="font-mono text-xs text-slate-500">{v.plate}</p>
                            </div>
                            <span className="text-xs text-orange-600">Select</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No vehicles on record for this customer.</p>
                    )}
                    <button onClick={() => setShowCreateVehicle(v => !v)}
                      className="text-sm text-orange-600 hover:underline flex items-center gap-1">
                      <Plus className="h-3.5 w-3.5" />Add new vehicle
                    </button>
                    {showCreateVehicle && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                        <p className="text-sm font-semibold text-slate-700">New Vehicle</p>
                        <div className="grid grid-cols-2 gap-3">
                          <input placeholder="Make *" value={newVehicleForm.make}
                            onChange={e => setNewVehicleForm(p => ({ ...p, make: e.target.value }))}
                            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                          <input placeholder="Model *" value={newVehicleForm.model}
                            onChange={e => setNewVehicleForm(p => ({ ...p, model: e.target.value }))}
                            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                          <input placeholder="Plate *" value={newVehicleForm.plate}
                            onChange={e => setNewVehicleForm(p => ({ ...p, plate: e.target.value.toUpperCase() }))}
                            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-mono" />
                          <input type="number" placeholder="Year" value={newVehicleForm.year}
                            onChange={e => setNewVehicleForm(p => ({ ...p, year: parseInt(e.target.value) }))}
                            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="outline" onClick={() => setShowCreateVehicle(false)}>Cancel</Button>
                          <Button size="sm" onClick={createVehicle}
                            disabled={!newVehicleForm.make || !newVehicleForm.model || !newVehicleForm.plate}>
                            Save & Select
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Service */}
            <div>
              <h3 className="font-semibold text-slate-900 mb-3">Service Details</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Service Type *</label>
                  {(() => {
                    const vehicleMake = pickedVehicle?.make ?? '';
                    const activePacks = maintenancePacks.filter(p => {
                      if (!p.isActive) return false;
                      const makes = Array.isArray(p.applicableMakes) ? p.applicableMakes : (typeof p.applicableMakes === 'string' ? JSON.parse(p.applicableMakes) : []);
                      if (!vehicleMake || !makes?.length) return true;
                      return makes.some((m: any) => m.toLowerCase() === vehicleMake.toLowerCase());
                    });
                    const categories = Array.from(new Set(activePacks.map(p => p.category)));
                    return (
                      <>
                        {vehicleMake && activePacks.length < maintenancePacks.filter(p => p.isActive).length && (
                          <p className="text-xs text-blue-600 mb-1 flex items-center gap-1">
                            <Car className="h-3 w-3" />
                            Showing packs for <strong className="ml-0.5">{vehicleMake}</strong>
                          </p>
                        )}
                        <select value={newAppointment.serviceType || ''}
                          onChange={e => {
                            const enumValue = e.target.value;
                            console.log('Service Type selected:', enumValue);
                            const pack = activePacks.length > 0 ? maintenancePacks.find(p => mapServiceTypeToEnum(p.category) === enumValue) : undefined;
                            console.log('Found pack:', pack);
                            setNewAppointment(prev => {
                              const updated = {
                                ...prev,
                                serviceType: enumValue,
                                estimatedCost: pack ? pack.totalAmount : prev.estimatedCost,
                              };
                              console.log('Updated newAppointment:', updated);
                              return updated;
                            });
                          }}
                          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm">
                          <option value="">Select service type...</option>
                          {activePacks.length > 0 ? (
                            categories.map(cat => (
                              <optgroup key={cat} label={cat}>
                                {activePacks.filter(p => p.category === cat).map(p => (
                                  <option key={p.id} value={mapServiceTypeToEnum(p.category)}>{p.name}</option>
                                ))}
                              </optgroup>
                            ))
                          ) : (
                            FALLBACK_SERVICE_TYPES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)
                          )}
                        </select>
                      </>
                    );
                  })()}
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Description *</label>
                  <textarea value={newAppointment.description || ''}
                    onChange={e => setNewAppointment(p => ({ ...p, description: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm" rows={3}
                    placeholder="Describe the service required..." />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Estimated Cost (Kz)
                      {maintenancePacks.some(p => p.name === newAppointment.serviceType) && (
                        <span className="ml-2 text-xs text-teal-600 font-normal">from pack</span>
                      )}
                    </label>
                    <input type="number" value={newAppointment.estimatedCost || ''}
                      onChange={e => setNewAppointment(p => ({ ...p, estimatedCost: parseFloat(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm" placeholder="35000" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Bay Number</label>
                    <input type="number" value={newAppointment.bayNumber || ''}
                      onChange={e => setNewAppointment(p => ({ ...p, bayNumber: parseInt(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm" placeholder="1" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Service Advisor</label>
                  <select
                    value={newAppointment.serviceAdvisorName || ''}
                    onChange={e => {
                      const adv = advisors.find(a => a.name === e.target.value);
                      setNewAppointment(p => ({ ...p, serviceAdvisorName: e.target.value, serviceAdvisorId: adv?.id }));
                    }}
                    disabled={advisorLoading}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                  >
                    <option value="">{advisorLoading ? 'Loading advisors…' : 'Select service advisor…'}</option>
                    {advisors.length === 0 && !advisorLoading && (
                      <option disabled>No advisors available</option>
                    )}
                    {advisors.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Notes</label>
                  <textarea value={newAppointment.notes || ''}
                    onChange={e => setNewAppointment(p => ({ ...p, notes: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm" rows={2}
                    placeholder="Additional notes..." />
                </div>
              </div>
            </div>

            {/* Validation errors display */}
            {appointmentError && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3">
                <p className="text-sm text-red-800 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{appointmentError.message}</span>
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => setShowNewAppointmentDialog(false)}>Cancel</Button>
              <Button
                onClick={() => {
                  submitAppointment();
                }}
                disabled={
                  savingAppointment ||
                  !pickedCustomer ||
                  !pickedVehicle ||
                  !newAppointment.serviceType ||
                  !newAppointment.description ||
                  !!(newAppointment.duration && (newAppointment.duration < 30 || newAppointment.duration > 480))
                }
                title={
                  !pickedCustomer ? 'Select a customer' :
                  !pickedVehicle ? 'Select a vehicle' :
                  !newAppointment.serviceType ? 'Select a service type' :
                  !newAppointment.description ? 'Enter a description' :
                  (newAppointment.duration && (newAppointment.duration < 30 || newAppointment.duration > 480)) ? 'Duration must be 30-480 minutes' :
                  'Create appointment'
                }
              >
                <CheckCircle className="h-4 w-4 mr-2" />Create Appointment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rebook Dialog */}
      <Dialog open={showRebookDialog} onOpenChange={setShowRebookDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
          </DialogHeader>
          {rebookApt && (
            <div className="space-y-4">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-600">{rebookApt.appointmentNumber}</p>
                <p className="font-medium">{rebookApt.customerName}</p>
                <p className="text-sm text-slate-600">{rebookApt.vehicleMake} {rebookApt.vehicleModel}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">New Date</label>
                <input
                  type="date"
                  value={rebookDate}
                  onChange={e => setRebookDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">New Time</label>
                <select
                  value={rebookTime}
                  onChange={e => setRebookTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  {TIME_SLOTS.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowRebookDialog(false)} className="flex-1">Cancel</Button>
                <Button onClick={confirmRebook} className="flex-1 bg-blue-600 hover:bg-blue-700">
                  Reschedule
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Inspection Modal - Using WalkAroundInspection Component */}
      <Dialog open={showInspectionModal} onOpenChange={setShowInspectionModal}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          {inspectionApt && (
            <div className="space-y-4">
              {/* Appointment & Vehicle Details Header */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Customer Details */}
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                      <User className="h-5 w-5 text-blue-600" />
                      Customer Details
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="text-slate-600">Name:</span>
                        <div className="font-medium text-slate-900">{inspectionApt.customerName}</div>
                      </div>
                      <div>
                        <span className="text-slate-600">Phone:</span>
                        <div className="font-medium text-slate-900">{inspectionApt.customerPhone}</div>
                      </div>
                      {inspectionApt.customerEmail && (
                        <div>
                          <span className="text-slate-600">Email:</span>
                          <div className="font-medium text-slate-900 break-all">{inspectionApt.customerEmail}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Vehicle Details */}
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                      <Car className="h-5 w-5 text-blue-600" />
                      Vehicle Details
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="text-slate-600">Make & Model:</span>
                        <div className="font-medium text-slate-900">{inspectionApt.vehicleMake} {inspectionApt.vehicleModel}</div>
                      </div>
                      <div>
                        <span className="text-slate-600">License Plate:</span>
                        <div className="font-mono font-bold text-slate-900 text-lg">{inspectionApt.vehiclePlate}</div>
                      </div>
                      <div>
                        <span className="text-slate-600">Service Type:</span>
                        <div className="font-medium text-slate-900">{inspectionApt.serviceType}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Appointment Details */}
                <div className="mt-4 pt-4 border-t border-blue-200 grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-slate-600">Appointment #</span>
                    <div className="font-mono font-semibold text-blue-600">{inspectionApt.appointmentNumber}</div>
                  </div>
                  <div>
                    <span className="text-slate-600">Date & Time</span>
                    <div className="font-medium text-slate-900">{new Date(inspectionApt.date).toLocaleDateString('pt-AO')} at {inspectionApt.time}</div>
                  </div>
                  <div>
                    <span className="text-slate-600">Duration</span>
                    <div className="font-medium text-slate-900">{inspectionApt.duration} hours</div>
                  </div>
                </div>

                {inspectionApt.description && (
                  <div className="mt-4 pt-4 border-t border-blue-200">
                    <span className="text-slate-600 text-sm">Notes:</span>
                    <div className="text-sm text-slate-700 mt-1 bg-white rounded px-3 py-2">{inspectionApt.description}</div>
                  </div>
                )}
              </div>

              {/* Walk Around Inspection Form */}
              <div className="border-t pt-4">
                <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-teal-600" />
                  Walk-Around Inspection
                </h3>
              </div>

              <WalkAroundInspection
                inspections={[]}
                onInspectionsChange={(inspections) => {
                  if (inspections.length > 0) {
                    handleInspectionComplete(inspections[0].id);
                  }
                }}
                customers={[{
                  id: inspectionApt.customerId,
                  firstName: inspectionApt.customerName.split(' ')[0] || '',
                  lastName: inspectionApt.customerName.split(' ').slice(1).join(' ') || '',
                  phone: inspectionApt.customerPhone,
                  email: inspectionApt.customerEmail || '',
                  status: 'active',
                  customerSince: '',
                  preferredContact: 'phone',
                  tags: [],
                  notes: [],
                }]}
                vehicles={[{
                  id: generateSafeId(),
                  plate: inspectionApt.vehiclePlate,
                  vin: '',
                  make: inspectionApt.vehicleMake,
                  model: inspectionApt.vehicleModel,
                  year: new Date().getFullYear(),
                  color: '',
                  engineType: '',
                  transmission: '',
                  currentMileage: 0,
                  ownerId: inspectionApt.customerId,
                  ownerName: inspectionApt.customerName,
                  ownerPhone: inspectionApt.customerPhone || '',
                  ownerEmail: inspectionApt.customerEmail || '',
                  firstRegistered: '',
                }]}
                appointments={[inspectionApt]}
                onAppointmentsChange={(apts) => setAppointments(() => apts)}
                maintenancePacks={[]}
                parts={[]}
                onVehicleInService={() => {}}
                vehiclesInService={[]}
                onVehiclesInServiceChange={() => {}}
                initialAppointment={inspectionApt}
                autoOpenForm={true}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Check-In Dialog */}
      {/* Full-Screen Vehicle Reception Inspection Modal */}
      {showDefectMarking && defectMarkingApt && (
        <div className="fixed inset-0 z-50 bg-slate-100 overflow-hidden flex flex-col">
          <VehicleReceptionInspection
            appointment={defectMarkingApt}
            onComplete={handleReceptionInspectionComplete}
            onCancel={() => setShowDefectMarking(false)}
          />
        </div>
      )}

      {/* Payment Processing Dialog */}
      {showPaymentDialog && paymentApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">Processar Pagamento</h2>
              <button
                onClick={() => {
                  setShowPaymentDialog(false);
                  setPaymentApt(null);
                }}
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Vehicle Info */}
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="text-sm text-slate-600">{paymentApt.vehicleMake} {paymentApt.vehicleModel}</p>
                <p className="font-semibold text-slate-900">{paymentApt.vehiclePlate}</p>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-sm font-semibold mb-2">Método de Pagamento</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500"
                >
                  <option value="dinheiro">Dinheiro</option>
                  <option value="transferencia">Transferência Bancária</option>
                  <option value="mobile">Dinheiro Móvel</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-sm font-semibold mb-2">Valor Pago (Kz)</label>
                <input
                  type="number"
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Payment Date */}
              <div>
                <label className="block text-sm font-semibold mb-2">Data do Pagamento</label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Reference */}
              <div>
                <label className="block text-sm font-semibold mb-2">Referência (opcional)</label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Nº de referência ou cheque"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Change Calculation for Cash */}
              {paymentMethod === 'dinheiro' && amountTendered && (
                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="text-sm text-green-700">
                    <p>Troco: <span className="font-bold">Kz {(parseFloat(amountTendered) - 0).toFixed(2)}</span></p>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-6">
              <Button
                onClick={handleProcessPayment}
                className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
              >
                <Receipt className="h-4 w-4 mr-2" />
                Confirmar Pagamento
              </Button>
              <Button
                onClick={() => {
                  setShowPaymentDialog(false);
                  setPaymentApt(null);
                }}
                variant="outline"
                className="flex-1"
              >
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
