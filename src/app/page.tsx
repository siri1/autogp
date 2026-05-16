"use client";

import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import LoginPage from '@/components/LoginPage';
import UserPermissions from '@/components/UserPermissions';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import ExportButton from '@/components/ExportButton';
import ReportsExportButton from '@/components/ReportsExportButton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  ShoppingCart,
  Download,
  FileSpreadsheet,
  Table2,
  BookOpen,
  FileText,
  ClipboardList,
  BarChart3,
  Home as HomeIcon,
  Wrench,
  Menu,
  X,
  Calendar,
  Clock,
  Package,
  UserCog,
  Settings,
  FileBarChart,
  Car,
  GitBranch,
  Shield,
  LogOut,
  Building2,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import WorkshopKPIs from '@/components/WorkshopKPIs';
import ChartOfAccounts from '@/components/ChartOfAccounts';
import QuotationsJobs from '@/components/QuotationsJobs';
import AppointmentBooking, { type Appointment } from '@/components/AppointmentBooking';
import PartsInventory, { type Part } from '@/components/PartsInventory';
import VehicleDatabase, { type Vehicle } from '@/components/VehicleDatabase';
import VehiclesInService, { type VehicleInService } from '@/components/VehiclesInService';
import CRM from '@/components/CRM';
import WorkflowView from '@/components/WorkflowView';
import MaintenancePacks from '@/components/MaintenancePacks';
import WalkAroundInspection from '@/components/WalkAroundInspection';
import ClockingSystem from '@/components/ClockingSystem';
import InvoicingWorkflow from '@/components/InvoicingWorkflow';
import CompletedJobs from '@/components/CompletedJobs';
import ReportingModule from '@/components/ReportingModule';
import TenantManagement from '@/components/TenantManagement';
import GarageManagement from '@/components/GarageManagement';
import GarageSettings from '@/components/GarageSettings';
import FleetManagement from '@/components/FleetManagement';
import { isSuperAdmin } from '@/lib/auth';
import { type CRMCustomer } from '@/lib/crm-data';
import { SAMPLE_SERVICE_RECORDS } from '@/components/VehicleDatabase';
import { type MaintenancePack } from '@/lib/maintenance-packs';
import { type VehicleInspection } from '@/lib/vehicle-inspection';
import { type Job, type Quotation, convertJobToInvoice, generateInvoiceNumber } from '@/lib/quotation-invoice';
import { type Invoice, type AccountingTransaction, type JournalEntry, generateEntriesFromInvoice, validateTransaction, SAMPLE_INVOICES } from '@/lib/chart-of-accounts';
import { exportSystemDocumentation } from '@/lib/documentation-export';
import { exportUserGuidePDF } from '@/lib/user-guide-export';

type Customer = {
  id: number;
  name: string;
  email: string;
  status: string;
  revenue: string;
  orders: number;
};

type MenuItem = {
  id: string;
  labelKey: string;
  descKey: string;
  icon: any;
  badge?: string;
  group?: string;   // shown as a section label above this item
};

const MENU_ITEMS: MenuItem[] = [
  // ── Overview ──────────────────────────────────────────────────────
  { id: 'dashboard',    labelKey: 'navDashboard',    descKey: 'navDashboardDesc',    icon: HomeIcon,      group: 'Overview' },

  // ── Daily Operations (follows the physical workshop flow) ──────────
  { id: 'appointments', labelKey: 'navAppointments', descKey: 'navAppointmentsDesc', icon: Calendar,      group: 'Operations' },
  { id: 'in-service',   labelKey: 'navInService',    descKey: 'navInServiceDesc',    icon: Wrench },
  { id: 'workflow',     labelKey: 'navWorkflow',     descKey: 'navWorkflowDesc',     icon: GitBranch },
  { id: 'quotations',   labelKey: 'navQuotations',   descKey: 'navQuotationsDesc',   icon: ClipboardList },
  { id: 'parts',        labelKey: 'navParts',        descKey: 'navPartsDesc',        icon: Package },
  { id: 'clocking',     labelKey: 'navClocking',     descKey: 'navClockingDesc',     icon: Clock },

  // ── Fulfillment ────────────────────────────────────────────────────
  { id: 'completed-jobs', labelKey: 'navCompletedJobs', descKey: 'navCompletedJobsDesc', icon: CheckCircle2, group: 'Fulfillment' },
  { id: 'invoicing',      labelKey: 'navInvoicing',     descKey: 'navInvoicingDesc',     icon: DollarSign },

  // ── Analytics ──────────────────────────────────────────────────────
  { id: 'kpis',         labelKey: 'navKpis',         descKey: 'navKpisDesc',         icon: BarChart3,     group: 'Analytics' },
  { id: 'reporting',    labelKey: 'navReporting',    descKey: 'navReportingDesc',    icon: FileBarChart },
  { id: 'accounting',   labelKey: 'navAccounting',   descKey: 'navAccountingDesc',   icon: BookOpen },

  // ── CRM ───────────────────────────────────────────────────────────
  { id: 'customers',    labelKey: 'navCustomers',    descKey: 'navCustomersDesc',    icon: Users,         group: 'CRM' },
  { id: 'vehicles',     labelKey: 'navVehicles',     descKey: 'navVehiclesDesc',     icon: Car },
  { id: 'maintenance',  labelKey: 'navMaintenance',  descKey: 'navMaintenanceDesc',  icon: Wrench },
  { id: 'fleet',        labelKey: 'navFleet',        descKey: 'navFleetDesc',        icon: Truck,         badge: 'Add-on' },

  // ── Admin ─────────────────────────────────────────────────────────
  { id: 'settings',     labelKey: 'navSettings',     descKey: 'navSettingsDesc',     icon: Settings,      group: 'Admin' },
  { id: 'users',        labelKey: 'navUsers',        descKey: 'navUsersDesc',        icon: Shield },
  { id: 'branches',     labelKey: 'navBranches',     descKey: 'navBranchesDesc',     icon: Building2 },
];

export default function Home() {
  const { t } = useLanguage();
  const { user, logout, can } = useAuth();
  const [data, setData]          = useState<Customer[]>([]);
  const [loading, setLoading]     = useState(true);
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [crmCustomers, setCrmCustomers] = useState<CRMCustomer[]>([]);
  const [sharedVehicles, setSharedVehicles] = useState<Vehicle[]>([]);
  const [sharedParts, setSharedParts] = useState<Part[]>([]);
  const [sharedMaintenancePacks, setSharedMaintenancePacks] = useState<MaintenancePack[]>([]);
  const [sharedInspections, setSharedInspections] = useState<VehicleInspection[]>([]);
  const [sharedJobs, setSharedJobs] = useState<Job[]>([]);
  const [sharedQuotations, setSharedQuotations] = useState<Quotation[]>([]);
  const [sharedAppointments, setSharedAppointments] = useState<Appointment[]>([]);
  const [sharedVehiclesInService, setSharedVehiclesInService] = useState<VehicleInService[]>([]);
  const [sharedCompletedJobs, setSharedCompletedJobs] = useState<any[]>([]);
  const [sharedInvoices, setSharedInvoices] = useState<Invoice[]>(SAMPLE_INVOICES);
  const [sharedTransactions, setSharedTransactions] = useState<AccountingTransaction[]>([]);
  const [pendingInspectionAppointment, setPendingInspectionAppointment] = useState<Appointment | null>(null);

  const fetchCustomers = async () => {
    try {
      const res       = await fetch('/api/customers');
      const customers = await res.json();
      setData(customers);
    } catch (err) {
      console.error('Failed to fetch customers', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllData = async () => {
    try {
      const [customers, vehicles, parts, packs, inspections, jobs, quotations, appointments, inService] = await Promise.all([
        fetch('/api/crm-customers').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/vehicles').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/parts').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/maintenance-packs').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/inspections').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/jobs').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/quotations').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/appointments').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
        fetch('/api/vehicles-in-service').then(r => r.json()).then(d => Array.isArray(d) ? d : []).catch(() => []),
      ]);
      setCrmCustomers(customers ?? []);
      setSharedVehicles(vehicles ?? []);
      setSharedParts(parts ?? []);
      setSharedMaintenancePacks(packs ?? []);
      setSharedInspections(inspections ?? []);
      setSharedJobs(jobs ?? []);
      setSharedQuotations(quotations ?? []);
      setSharedAppointments(appointments ?? []);
      setSharedVehiclesInService(inService ?? []);
    } catch (err) {
      console.error('Failed to fetch data', err);
    }
  };

  useEffect(() => {
    fetchCustomers();
    fetchAllData();
  }, []);

  // Gate: show login page if not authenticated (after all hooks)
  if (!user) return <LoginPage />;

  // SuperAdmin gets a completely separate platform management UI
  if (isSuperAdmin(user)) return <TenantManagement />;

  // Prepare export data
  const exportData = {
    headers: ['ID', 'Name', 'Email', 'Status', 'Revenue', 'Orders'],
    rows: data.map(item => [
      item.id,
      item.name,
      item.email,
      item.status,
      item.revenue,
      item.orders,
    ]),
    filename: 'customer-data',
    title: 'Customer Data Report',
  };

  // Calculate statistics
  const stats = {
    totalCustomers: data.length,
    activeCustomers: data.filter(d => d.status === 'Active').length,
    totalRevenue: data.reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0),
    totalOrders: data.reduce((sum, d) => sum + d.orders, 0),
  };

  const refreshData = () => { fetchCustomers(); };

  const postTransaction = (reference: string, description: string, date: string, entries: JournalEntry[]) => {
    const { totalDebit, totalCredit } = validateTransaction(entries);
    const tx: AccountingTransaction = {
      id: Date.now(),
      date,
      reference,
      description,
      entries,
      totalDebit,
      totalCredit,
      status: 'posted',
      createdBy: 'System',
    };
    setSharedTransactions(prev => [...prev, tx]);
  };

  // Advanced Reports Data with Multiple Sheets
  const comprehensiveReport = {
    title: 'Customer Analytics Report',
    companyName: 'Demo Company Inc.',
    summary: {
      totalRecords: data.length,
      dateRange: new Date().toLocaleDateString(),
      generatedBy: 'System',
    },
    sheets: [
      {
        name: 'Customer Overview',
        headers: ['ID', 'Name', 'Email', 'Status', 'Revenue', 'Orders'],
        rows: data.map(item => [
          item.id,
          item.name,
          item.email,
          item.status,
          item.revenue,
          item.orders,
        ]),
        totals: ['TOTAL', '', '', '', `$${stats.totalRevenue.toLocaleString()}`, stats.totalOrders],
        formatting: {
          alternateRows: true,
          headerColor: '4472C4',
          columnWidths: [8, 20, 30, 12, 15, 10],
        },
      },
      {
        name: 'Active Customers',
        headers: ['ID', 'Name', 'Email', 'Revenue', 'Orders'],
        rows: data
          .filter(item => item.status === 'Active')
          .map(item => [item.id, item.name, item.email, item.revenue, item.orders]),
        formatting: {
          alternateRows: true,
          headerColor: '70AD47',
        },
      },
      {
        name: 'Pending Customers',
        headers: ['ID', 'Name', 'Email', 'Revenue', 'Orders'],
        rows: data
          .filter(item => item.status === 'Pending')
          .map(item => [item.id, item.name, item.email, item.revenue, item.orders]),
        formatting: {
          alternateRows: true,
          headerColor: 'FFC000',
        },
      },
      {
        name: 'Revenue Analysis',
        headers: ['Status', 'Customer Count', 'Total Revenue', 'Avg Revenue'],
        rows: [
          [
            'Active',
            data.filter(d => d.status === 'Active').length,
            `$${data
              .filter(d => d.status === 'Active')
              .reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0)
              .toLocaleString()}`,
            `$${(
              data
                .filter(d => d.status === 'Active')
                .reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0) /
              (data.filter(d => d.status === 'Active').length || 1)
            ).toFixed(0)}`,
          ],
          [
            'Pending',
            data.filter(d => d.status === 'Pending').length,
            `$${data
              .filter(d => d.status === 'Pending')
              .reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0)
              .toLocaleString()}`,
            `$${(
              data
                .filter(d => d.status === 'Pending')
                .reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0) /
              (data.filter(d => d.status === 'Pending').length || 1)
            ).toFixed(0)}`,
          ],
          [
            'Inactive',
            data.filter(d => d.status === 'Inactive').length,
            `$${data
              .filter(d => d.status === 'Inactive')
              .reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0)
              .toLocaleString()}`,
            `$${(
              data
                .filter(d => d.status === 'Inactive')
                .reduce((sum, d) => sum + parseFloat(String(d.revenue).replace('$', '').replace(',', '')), 0) /
              (data.filter(d => d.status === 'Inactive').length || 1)
            ).toFixed(0)}`,
          ],
        ],
        formatting: {
          alternateRows: true,
          headerColor: 'C55A11',
        },
      },
    ],
  };

  const renderContent = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-4xl font-bold text-slate-900">{t.dashTitle}</h1>
                <p className="text-slate-600 mt-2">{t.dashSubtitle}</p>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={exportUserGuidePDF}>
                  <BookOpen className="h-4 w-4 mr-2" />
                  {t.dashUserGuide}
                </Button>
                <Button variant="outline" onClick={exportSystemDocumentation}>
                  <FileText className="h-4 w-4 mr-2" />
                  {t.dashExportDocs}
                </Button>
                <Button variant="outline" onClick={refreshData}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {t.dashRefresh}
                </Button>
              </div>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    {t.dashTotalCustomers}
                  </CardTitle>
                  <Users className="h-4 w-4 text-blue-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalCustomers}</div>
                  <p className="text-xs text-slate-500 flex items-center mt-1">
                    <TrendingUp className="h-3 w-3 mr-1 text-green-600" />
                    +12% from last month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    {t.dashActiveCustomers}
                  </CardTitle>
                  <Users className="h-4 w-4 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.activeCustomers}</div>
                  <p className="text-xs text-slate-500 flex items-center mt-1">
                    <TrendingUp className="h-3 w-3 mr-1 text-green-600" />
                    +8% from last month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    {t.dashTotalRevenue}
                  </CardTitle>
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${stats.totalRevenue.toLocaleString()}</div>
                  <p className="text-xs text-slate-500 flex items-center mt-1">
                    <TrendingUp className="h-3 w-3 mr-1 text-green-600" />
                    +23% from last month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    {t.dashTotalOrders}
                  </CardTitle>
                  <ShoppingCart className="h-4 w-4 text-purple-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalOrders}</div>
                  <p className="text-xs text-slate-500 flex items-center mt-1">
                    <TrendingDown className="h-3 w-3 mr-1 text-red-600" />
                    -3% from last month
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Quick Access Cards */}
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-4">{t.all === 'All' ? 'Quick Access' : t.all === 'Todos' ? 'Acesso Rápido' : t.all === 'Tous' ? 'Accès Rapide' : t.all === '全部' ? '快速访问' : 'Acceso Rápido'}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { view: 'appointments', icon: Calendar, color: 'blue',    label: t.navAppointments,   desc: t.navAppointmentsDesc },
                  { view: 'clocking',     icon: Clock,    color: 'orange',  label: t.navClocking,       desc: t.navClockingDesc },
                  { view: 'customers',    icon: Users,    color: 'purple',  label: t.navCustomers,      desc: t.navCustomersDesc },
                  { view: 'quotations',   icon: ClipboardList, color: 'green', label: t.navQuotations,  desc: t.navQuotationsDesc },
                  { view: 'parts',        icon: Package,  color: 'indigo',  label: t.navParts,          desc: t.navPartsDesc },
                  { view: 'accounting',   icon: BookOpen, color: 'emerald', label: t.navAccounting,     desc: t.navAccountingDesc },
                ].map(({ view, icon: Icon, color, label, desc }) => (
                  <Card key={view} className={`cursor-pointer hover:shadow-lg transition-shadow hover:border-${color}-400`} onClick={() => setActiveView(view)}>
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <div className={`p-3 bg-${color}-100 rounded-lg`}>
                          <Icon className={`h-6 w-6 text-${color}-600`} />
                        </div>
                        <div>
                          <CardTitle className="text-base">{label}</CardTitle>
                          <CardDescription className="text-xs">{desc}</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        );

      case 'workflow':
        return <WorkflowView onNavigate={setActiveView} />;

      case 'appointments':
        return (
          <AppointmentBooking
            customers={crmCustomers}
            vehicles={sharedVehicles}
            onCustomersChange={(customers) => {
              setCrmCustomers(customers);
              fetch('/api/crm-customers', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(customers) })
                .then(async r => {
                  const text = await r.text();
                  if (!r.ok) {
                    console.error('Customer save error:', r.status, text);
                    alert('Error saving customer: ' + text);
                    return;
                  }
                })
                .catch(e => console.error('Customer save failed:', e));
            }}
            onVehiclesChange={(vehicles) => {
              setSharedVehicles(vehicles);
              fetch('/api/vehicles', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(vehicles) });
            }}
            appointments={sharedAppointments}
            onAppointmentsChange={(appointments) => {
              console.log('Saving appointments:', appointments.length);
              setSharedAppointments(appointments);
              fetch('/api/appointments', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(appointments) })
                .then(r => r.json())
                .then(data => {
                  if (data.error) console.error('Appointment save error:', data.error);
                  else console.log('Appointments saved successfully');
                })
                .catch(e => console.error('Appointment save failed:', e));
            }}
            onVehicleInService={v => {
              const updated = [v, ...sharedVehiclesInService];
              setSharedVehiclesInService(updated);
              fetch('/api/vehicles-in-service', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(updated) });
            }}
            maintenancePacks={sharedMaintenancePacks}
            parts={sharedParts}
            onInspectionRequested={(apt) => {
              setPendingInspectionAppointment(apt);
              setActiveView('inspection');
            }}
          />
        );

      case 'inspection':
        return (
          <WalkAroundInspection
            inspections={sharedInspections}
            onInspectionsChange={(inspections) => {
              setSharedInspections(inspections);
              fetch('/api/inspections', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(inspections) })
                .then(r => r.json())
                .then(data => data.error && console.error('Inspection save error:', data.error))
                .catch(e => console.error('Inspection save failed:', e));
            }}
            customers={crmCustomers}
            vehicles={sharedVehicles}
            appointments={sharedAppointments}
            onAppointmentsChange={(appointments) => {
              console.log('Saving appointments:', appointments.length);
              setSharedAppointments(appointments);
              fetch('/api/appointments', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(appointments) })
                .then(r => r.json())
                .then(data => {
                  if (data.error) console.error('Appointment save error:', data.error);
                  else console.log('Appointments saved successfully');
                })
                .catch(e => console.error('Appointment save failed:', e));
            }}
            maintenancePacks={sharedMaintenancePacks}
            parts={sharedParts}
            quotations={sharedQuotations}
            onQuotationsChange={(quotations) => {
              setSharedQuotations(quotations);
              fetch('/api/quotations', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(quotations) })
                .then(async r => {
                  const text = await r.text();
                  if (!r.ok) {
                    console.error('Quotation API error:', r.status, text);
                    return;
                  }
                  try {
                    const data = JSON.parse(text);
                    if (data?.error) console.error('Quotation save error:', data.error);
                  } catch (e) {
                    console.error('Quotation response parse error:', e);
                  }
                })
                .catch(e => console.error('Quotation save failed:', e));
            }}
            onVehicleInService={v => {
              const updated = [v, ...sharedVehiclesInService];
              setSharedVehiclesInService(updated);
              fetch('/api/vehicles-in-service', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(updated) });
            }}
            vehiclesInService={sharedVehiclesInService}
            onVehiclesInServiceChange={(inService) => {
              setSharedVehiclesInService(inService);
              fetch('/api/vehicles-in-service', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(inService) });
            }}
            initialAppointment={pendingInspectionAppointment ?? undefined}
            autoOpenForm={pendingInspectionAppointment !== null}
          />
        );

      case 'clocking':
        return (
          <ClockingSystem
            vehiclesInService={sharedVehiclesInService}
            jobs={sharedJobs}
            quotations={sharedQuotations}
            onClockingData={(clockingData) => {
              // Save clocking data - future integration with invoice
              console.log('Clocking data:', clockingData);
              fetch('/api/clocking', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(clockingData),
              })
                .then(r => r.json())
                .then(data => console.log('Clocking saved:', data))
                .catch(e => console.error('Clocking save failed:', e));
            }}
          />
        );

      case 'customers':
        return (
          <CRM
            customers={crmCustomers}
            onCustomersChange={(customers) => {
              setCrmCustomers(customers);
              fetch('/api/crm-customers', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(customers) });
            }}
            vehicles={sharedVehicles}
            onVehiclesChange={(vehicles) => {
              setSharedVehicles(vehicles);
              fetch('/api/vehicles', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(vehicles) });
            }}
            serviceRecords={SAMPLE_SERVICE_RECORDS}
            appointments={sharedAppointments}
            jobs={sharedJobs}
          />
        );

      case 'vehicles':
        return (
          <VehicleDatabase
            customers={crmCustomers}
            vehicles={sharedVehicles}
            onVehiclesChange={(vehicles) => {
              setSharedVehicles(vehicles);
              fetch('/api/vehicles', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(vehicles) });
            }}
          />
        );

      case 'in-service':
        return (
          <VehiclesInService
            vehicles={sharedVehiclesInService}
            onVehiclesChange={(vehicles) => {
              setSharedVehiclesInService(vehicles);
              fetch('/api/vehicles-in-service', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(vehicles) });
            }}
            maintenancePacks={sharedMaintenancePacks}
            parts={sharedParts}
            jobs={sharedJobs}
            onJobCreated={job => setSharedJobs(prev => [job, ...prev])}
            onJobCompleted={(completedJob) => {
              // Atomic transaction: Remove from in-service AND save completed job in a single operation
              const updatedInService = sharedVehiclesInService.filter(v => v.jobNumber !== completedJob.jobNumber);

              setSharedCompletedJobs(prev => [completedJob, ...prev]);
              setSharedVehiclesInService(updatedInService);

              console.log('Job completed and moved to Completed Jobs:', completedJob);

              // Single API call for the collection transition (handles both removal and completion)
              fetch('/api/job-collection-completion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  completedJob,
                  vehiclesInServiceAfterRemoval: updatedInService
                })
              })
                .catch(err => {
                  // Rollback on failure
                  console.error('Failed to complete job collection:', err);
                  setSharedVehiclesInService(sharedVehiclesInService);
                  setSharedCompletedJobs(prev => prev.filter(j => j.jobNumber !== completedJob.jobNumber));
                  alert('Error: Could not complete job transition. Please try again.');
                });
            }}
            existingJobsCount={sharedJobs.length}
          />
        );

      case 'parts':
        return (
          <PartsInventory
            parts={sharedParts}
            onPartsChange={(parts) => {
              setSharedParts(parts);
              fetch('/api/parts', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(parts) });
            }}
          />
        );

      case 'maintenance':
        return (
          <MaintenancePacks
            packs={sharedMaintenancePacks}
            onPacksChange={(packs) => {
              setSharedMaintenancePacks(packs);
              fetch('/api/maintenance-packs', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(packs) });
            }}
          />
        );

      case 'kpis':
        return <WorkshopKPIs />;

      case 'quotations':
        return (
          <QuotationsJobs
            customers={crmCustomers}
            vehicles={sharedVehicles}
            onCustomersChange={(customers) => {
              setCrmCustomers(customers);
              fetch('/api/crm-customers', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(customers) });
            }}
            onVehiclesChange={(vehicles) => {
              setSharedVehicles(vehicles);
              fetch('/api/vehicles', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(vehicles) });
            }}
            parts={sharedParts}
            maintenancePacks={sharedMaintenancePacks}
            quotations={sharedQuotations}
            vehiclesInService={sharedVehiclesInService}
            onVehiclesInServiceChange={(vehicles) => {
              setSharedVehiclesInService(vehicles);
            }}
            onQuotationsChange={(quotations) => {
              setSharedQuotations(quotations);
              fetch('/api/quotations', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(quotations) })
                .then(async r => {
                  const text = await r.text();
                  if (!r.ok) {
                    console.error('Quotation API error:', r.status, text);
                    return;
                  }
                  try {
                    const data = JSON.parse(text);
                    if (data?.error) console.error('Quotation save error:', data.error);
                  } catch (e) {
                    console.error('Quotation response parse error:', e);
                  }
                })
                .catch(e => console.error('Quotation save failed:', e));
            }}
            jobs={sharedJobs}
            onJobsChange={(jobs) => {
              setSharedJobs(jobs);
              fetch('/api/jobs', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(jobs) });
            }}
          />
        );

      case 'reporting':
        return <ReportingModule onNavigate={setActiveView} />;

      case 'accounting':
        return <ChartOfAccounts />;

      case 'completed-jobs':
        return (
          <CompletedJobs
            completedJobs={sharedCompletedJobs}
            onJobsChange={(jobs) => setSharedCompletedJobs(jobs)}
            jobs={sharedJobs}
            onInvoiceCreated={async (fullJob) => {
              try {
                // Create invoice via API
                const response = await fetch('/api/invoices', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    jobId: fullJob.id
                  })
                });

                if (response.ok) {
                  const newInvoice = await response.json();

                  // Update local state
                  const invoiceNumber = newInvoice.invoiceNumber;
                  const invoice = convertJobToInvoice(fullJob, invoiceNumber);
                  setSharedInvoices(prev => [...prev, invoice]);
                  postTransaction(invoice.invoiceNumber, `Invoice - ${invoice.customerName}`, invoice.date, generateEntriesFromInvoice(invoice));
                  setSharedJobs(prev => prev.map(j => j.jobNumber === fullJob.jobNumber ? { ...j, status: 'invoiced' as const } : j));

                  alert(`Invoice ${invoiceNumber} created. Go to Invoicing tab to process payment.`);
                } else {
                  const error = await response.json();
                  console.error('Failed to create invoice:', error);
                  alert(`Error: ${error.error}`);
                }
              } catch (err) {
                console.error('Error creating invoice:', err);
                alert('Failed to create invoice');
              }
            }}
          />
        );

      case 'invoicing':
        return <InvoicingWorkflow />;

      case 'fleet':
        return <FleetManagement />;

      case 'settings':
        return <GarageSettings />;

      case 'users':
        return <UserPermissions />;

      case 'branches':
        return <GarageManagement />;

      default:
        return null;
    }
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-slate-900 text-white transition-all duration-300 flex flex-col`}>
        {/* Logo/Header */}
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center justify-between">
            {sidebarOpen && (
              <div>
                <h2 className="font-bold text-lg">{t.appTitle}</h2>
                <p className="text-xs text-slate-400">{t.appSubtitle}</p>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-white hover:bg-slate-800"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 p-4 space-y-0.5 overflow-y-auto">
          {MENU_ITEMS.filter(item => can(item.id as any)).map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const label = (t as any)[item.labelKey] as string ?? item.id;
            const desc  = (t as any)[item.descKey]  as string ?? '';

            return (
              <div key={item.id}>
                {item.group && sidebarOpen && (
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 px-3 pt-4 pb-1 select-none">
                    {item.group}
                  </p>
                )}
                {item.group && !sidebarOpen && (
                  <div className="border-t border-slate-700 mt-3 mb-1 mx-1" />
                )}
                <button
                  onClick={() => setActiveView(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-lg'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  {sidebarOpen && (
                    <div className="text-left flex-1">
                      <div className="font-medium text-sm flex items-center gap-1.5">
                        {label}
                        {item.badge && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-500 text-white leading-none">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs opacity-75">{desc}</div>
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </nav>

        {/* User Profile + Logout + Language Switcher */}
        <div className="p-4 border-t border-slate-700 space-y-3">
          {/* User card */}
          {user && (
            <div className={`flex items-center gap-2 ${sidebarOpen ? '' : 'justify-center'}`}>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                {user.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              {sidebarOpen && (
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{user.email}</div>
                </div>
              )}
              <button
                onClick={logout}
                title="Sign out"
                className="flex-shrink-0 text-slate-400 hover:text-red-400 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
          <LanguageSwitcher />
          {sidebarOpen && (
            <div className="text-xs text-slate-400">
              <p>© 2026 AutoGP Workshop</p>
              <p className="mt-1">Angolan GAAP Compliant</p>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-8">
          {renderContent()}
        </div>
      </div>

    </div>
  );
}