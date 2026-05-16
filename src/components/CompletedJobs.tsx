"use client";

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  CheckCircle2, Calendar, DollarSign, Car, User, Clock, Download, Eye, FileText,
} from 'lucide-react';
import type { Job } from '@/lib/quotation-invoice';
import type { Invoice } from '@/lib/chart-of-accounts';

interface CompletedJob {
  id: number;
  jobNumber: string;
  vehiclePlate: string;
  vehicleMake: string;
  vehicleModel: string;
  ownerName: string;
  ownerPhone: string;
  technicianName: string;
  serviceType: string;
  dateStarted: string;
  dateCompleted: string;
  hoursWorked: number;
  frtHours: number;
  invoiceNumber: string;
  invoiceTotal: number;
  paymentStatus: 'paid' | 'pending' | 'credit';
  notes?: string;
}

interface CompletedJobsProps {
  completedJobs?: CompletedJob[];
  onJobsChange?: (jobs: CompletedJob[]) => void;
  jobs?: Job[];
  onInvoiceCreated?: (job: Job) => void;
}

const SAMPLE_COMPLETED_JOBS: CompletedJob[] = [
  {
    id: 1,
    jobNumber: 'JOB-2026-0001',
    vehiclePlate: 'LD-12-34-AB',
    vehicleMake: 'Toyota',
    vehicleModel: 'Hilux',
    ownerName: 'John Smith',
    ownerPhone: '+244 923 456 789',
    technicianName: 'Mike Rodriguez',
    serviceType: 'Full Service',
    dateStarted: '2026-04-28',
    dateCompleted: '2026-04-28',
    hoursWorked: 1.33,
    frtHours: 4.0,
    invoiceNumber: 'INV-2026-0001',
    invoiceTotal: 1956.81,
    paymentStatus: 'paid',
    notes: 'All items completed. Quality check passed.',
  },
  {
    id: 2,
    jobNumber: 'JOB-2026-0002',
    vehiclePlate: 'LD-56-78-CD',
    vehicleMake: 'Honda',
    vehicleModel: 'Accord',
    ownerName: 'Maria Costa',
    ownerPhone: '+244 923 111 222',
    technicianName: 'Sarah Chen',
    serviceType: 'Brake Service',
    dateStarted: '2026-04-27',
    dateCompleted: '2026-04-28',
    hoursWorked: 2.5,
    frtHours: 2.0,
    invoiceNumber: 'INV-2026-0002',
    invoiceTotal: 2150.50,
    paymentStatus: 'paid',
  },
  {
    id: 3,
    jobNumber: 'JOB-2026-0003',
    vehiclePlate: 'LD-90-12-EF',
    vehicleMake: 'BMW',
    vehicleModel: 'X5',
    ownerName: 'Carlos Silva',
    ownerPhone: '+244 923 333 444',
    technicianName: 'Mike Rodriguez',
    serviceType: 'Engine Diagnostics',
    dateStarted: '2026-04-29',
    dateCompleted: '2026-04-30',
    hoursWorked: 3.75,
    frtHours: 3.0,
    invoiceNumber: 'INV-2026-0003',
    invoiceTotal: 1850.25,
    paymentStatus: 'pending',
  },
  {
    id: 4,
    jobNumber: 'JOB-2026-0004',
    vehiclePlate: 'LD-34-56-GH',
    vehicleMake: 'Mercedes',
    vehicleModel: 'C-Class',
    ownerName: 'ACME Logistics',
    ownerPhone: '+244 923 555 666',
    technicianName: 'David Thompson',
    serviceType: 'Fleet Maintenance',
    dateStarted: '2026-04-26',
    dateCompleted: '2026-04-29',
    hoursWorked: 6.5,
    frtHours: 6.0,
    invoiceNumber: 'INV-2026-0004',
    invoiceTotal: 3200.75,
    paymentStatus: 'credit',
  },
];

export default function CompletedJobs({
  completedJobs: propCompletedJobs,
  onJobsChange,
  jobs: fullJobs = [],
  onInvoiceCreated,
}: CompletedJobsProps) {
  const [jobs, setJobs] = useState<CompletedJob[]>([]);
  const [selectedJob, setSelectedJob] = useState<CompletedJob | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending' | 'credit'>('all');
  const [loading, setLoading] = useState(true);

  // Fetch completed jobs from database on mount
  useEffect(() => {
    const loadCompletedJobs = async () => {
      try {
        setLoading(true);
        // Get all jobs from database and filter for completed ones
        const res = await fetch('/api/jobs');
        const allJobs = await res.json();

        // Filter for completed jobs and transform to CompletedJob format
        const completed = allJobs
          .filter((job: any) => job.status === 'completed' || job.cardStatus === 'COMPLETED')
          .map((job: any) => ({
            id: job.id,
            jobNumber: job.jobNumber,
            vehiclePlate: job.vehiclePlate,
            vehicleMake: job.vehicleMake,
            vehicleModel: job.vehicleModel,
            ownerName: job.customerName,
            ownerPhone: '',
            technicianName: job.assignedTechnicianName || 'Unassigned',
            serviceType: 'Service',
            dateStarted: job.startDate,
            dateCompleted: job.actualCompletionDate || job.startDate,
            hoursWorked: 0,
            frtHours: 0,
            invoiceNumber: '', // Will be set when invoiced
            invoiceTotal: Number(job.total) || 0,
            paymentStatus: job.invoiceId ? (job.cardStatus === 'PAID' ? 'paid' : 'pending') : 'pending',
            notes: job.notes || '',
          }));

        setJobs(completed);
      } catch (err) {
        console.error('Failed to load completed jobs:', err);
        // Fall back to props if provided
        setJobs(propCompletedJobs || SAMPLE_COMPLETED_JOBS);
      } finally {
        setLoading(false);
      }
    };

    loadCompletedJobs();
  }, [propCompletedJobs]);

  const filteredJobs = filter === 'all'
    ? jobs
    : jobs.filter(job => job.paymentStatus === filter);

  const totalRevenue = jobs.reduce((sum, job) => sum + job.invoiceTotal, 0);
  const paidRevenue = jobs.filter(j => j.paymentStatus === 'paid').reduce((sum, job) => sum + job.invoiceTotal, 0);
  const pendingRevenue = jobs.filter(j => j.paymentStatus === 'pending').reduce((sum, job) => sum + job.invoiceTotal, 0);
  const creditRevenue = jobs.filter(j => j.paymentStatus === 'credit').reduce((sum, job) => sum + job.invoiceTotal, 0);

  const fmtAOA = (value: number) =>
    `AOA ${value.toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleCreateInvoice = async (completedJob: CompletedJob) => {
    try {
      let fullJob = fullJobs.find(j => j.jobNumber === completedJob.jobNumber);

      // If job doesn't exist in database, create it first
      if (!fullJob) {
        console.log('Creating new job in database:', completedJob.jobNumber);
        const jobData = {
          jobNumber: completedJob.jobNumber,
          customerId: 1,
          customerName: completedJob.ownerName,
          vehicleMake: completedJob.vehicleMake,
          vehicleModel: completedJob.vehicleModel,
          vehiclePlate: completedJob.vehiclePlate,
          startDate: completedJob.dateStarted,
          estimatedCompletionDate: completedJob.dateCompleted,
          actualCompletionDate: completedJob.dateCompleted,
          status: 'completed',
          cardStatus: 'COMPLETED',
          items: [],
          subtotal: Math.round(completedJob.invoiceTotal / 1.14 * 100) / 100,
          vatAmount: Math.round(completedJob.invoiceTotal * 0.14 * 100) / 100,
          total: completedJob.invoiceTotal,
          notes: completedJob.notes || '',
        };

        const res = await fetch('/api/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(jobData),
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to create job in database');
        }

        fullJob = await res.json();
        console.log('Job created successfully:', fullJob);
        alert(`Job ${completedJob.jobNumber} saved to database.\n\nGo to the Invoicing tab to review and create an invoice.`);
        return;
      }

      // Job exists, check if already invoiced
      if (fullJob?.status === 'invoiced') {
        alert(`Job ${completedJob.jobNumber} has already been invoiced.`);
        return;
      }

      // Call the callback for additional processing if needed
      onInvoiceCreated?.(fullJob);
    } catch (err) {
      console.error('Error processing job for invoicing:', err);
      alert(`Failed to process job: ${err instanceof Error ? err.message : 'Unknown error'}\n\nPlease check the browser console for more details.`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-4xl font-bold text-slate-900 flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
            Completed Jobs
          </h1>
          <p className="text-slate-600 mt-1">Archive of all completed service jobs with payment tracking</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-600 mb-1">Total Jobs Completed</p>
            <p className="text-3xl font-bold text-slate-900">{jobs.length}</p>
            <Badge className="mt-2 bg-blue-100 text-blue-700">This month</Badge>
          </CardContent>
        </Card>

        <Card className="bg-green-50 border-green-200">
          <CardContent className="pt-4">
            <p className="text-xs text-green-700 mb-1">Paid Revenue</p>
            <p className="text-lg font-bold text-green-900">{fmtAOA(paidRevenue)}</p>
            <Badge className="mt-2 bg-green-100 text-green-700">
              {jobs.filter(j => j.paymentStatus === 'paid').length} jobs
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="pt-4">
            <p className="text-xs text-amber-700 mb-1">Pending Payment</p>
            <p className="text-lg font-bold text-amber-900">{fmtAOA(pendingRevenue)}</p>
            <Badge className="mt-2 bg-amber-100 text-amber-700">
              {jobs.filter(j => j.paymentStatus === 'pending').length} jobs
            </Badge>
          </CardContent>
        </Card>

        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-4">
            <p className="text-xs text-blue-700 mb-1">Credit Account</p>
            <p className="text-lg font-bold text-blue-900">{fmtAOA(creditRevenue)}</p>
            <Badge className="mt-2 bg-blue-100 text-blue-700">
              {jobs.filter(j => j.paymentStatus === 'credit').length} jobs
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={filter === 'all' ? 'default' : 'outline'}
          onClick={() => setFilter('all')}
          className="text-sm"
        >
          All ({jobs.length})
        </Button>
        <Button
          variant={filter === 'paid' ? 'default' : 'outline'}
          onClick={() => setFilter('paid')}
          className="text-sm border-green-300"
        >
          Paid ({jobs.filter(j => j.paymentStatus === 'paid').length})
        </Button>
        <Button
          variant={filter === 'pending' ? 'default' : 'outline'}
          onClick={() => setFilter('pending')}
          className="text-sm border-amber-300"
        >
          Pending ({jobs.filter(j => j.paymentStatus === 'pending').length})
        </Button>
        <Button
          variant={filter === 'credit' ? 'default' : 'outline'}
          onClick={() => setFilter('credit')}
          className="text-sm border-blue-300"
        >
          Credit ({jobs.filter(j => j.paymentStatus === 'credit').length})
        </Button>
      </div>

      {/* Jobs Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="px-4 py-8 text-center text-slate-500">
              <p>Loading completed jobs from database...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Job #</th>
                    <th className="px-4 py-3 text-left font-semibold">Vehicle</th>
                    <th className="px-4 py-3 text-left font-semibold">Owner</th>
                    <th className="px-4 py-3 text-left font-semibold">Technician</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                    <th className="px-4 py-3 text-center font-semibold">Status</th>
                    <th className="px-4 py-3 text-left font-semibold">Completed</th>
                    <th className="px-4 py-3 text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        No jobs found
                      </td>
                    </tr>
                  ) : (
                  filteredJobs.map(job => (
                    <tr key={job.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span className="font-mono font-bold text-blue-700">{job.jobNumber}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Car className="h-4 w-4 text-slate-400" />
                          <div>
                            <p className="font-semibold">{job.vehicleMake} {job.vehicleModel}</p>
                            <p className="text-xs text-slate-500 font-mono">{job.vehiclePlate}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-semibold">{job.ownerName}</p>
                          <p className="text-xs text-slate-500">{job.ownerPhone}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <User className="h-4 w-4 text-slate-400" />
                          {job.technicianName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{fmtAOA(job.invoiceTotal)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge className={`${
                          job.paymentStatus === 'paid'
                            ? 'bg-green-100 text-green-700'
                            : job.paymentStatus === 'pending'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                        }`}>
                          {job.paymentStatus === 'credit' ? 'Fleet Account' : job.paymentStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-slate-600">
                          <Calendar className="h-4 w-4" />
                          {job.dateCompleted}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex gap-1 justify-center">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedJob(job);
                              setShowDetails(true);
                            }}
                            className="text-xs"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {(() => {
                            const fullJob = fullJobs.find(j => j.jobNumber === job.jobNumber);
                            const alreadyInvoiced = fullJob?.status === 'invoiced';
                            if (!fullJob) return null;
                            return (
                              <Button
                                size="sm"
                                variant={alreadyInvoiced ? 'ghost' : 'outline'}
                                disabled={alreadyInvoiced}
                                onClick={() => handleCreateInvoice(job)}
                                className={`text-xs ${alreadyInvoiced ? 'text-slate-400' : 'text-green-700 border-green-300'}`}
                                title={alreadyInvoiced ? 'Already invoiced' : 'Create Invoice'}
                              >
                                {alreadyInvoiced ? 'Invoiced' : 'Invoice'}
                              </Button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Details Dialog */}
      {selectedJob && (
        <Dialog open={showDetails} onOpenChange={setShowDetails}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{selectedJob.jobNumber} - {selectedJob.vehicleMake} {selectedJob.vehicleModel}</DialogTitle>
            </DialogHeader>

            <div className="space-y-6">
              {/* Customer & Vehicle */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-lg">
                  <p className="text-xs text-slate-600 mb-2 font-semibold">CUSTOMER</p>
                  <p className="font-semibold">{selectedJob.ownerName}</p>
                  <p className="text-sm text-slate-600">{selectedJob.ownerPhone}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-lg">
                  <p className="text-xs text-slate-600 mb-2 font-semibold">VEHICLE</p>
                  <p className="font-mono font-bold">{selectedJob.vehiclePlate}</p>
                  <p className="text-sm text-slate-600">{selectedJob.vehicleMake} {selectedJob.vehicleModel}</p>
                </div>
              </div>

              {/* Service Details */}
              <div className="border-t pt-4">
                <h4 className="font-semibold mb-3">Service Details</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Service Type</p>
                    <p className="font-semibold">{selectedJob.serviceType}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Technician</p>
                    <p className="font-semibold">{selectedJob.technicianName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Hours (FRT / Actual)</p>
                    <p className="font-semibold">{selectedJob.frtHours}h / {selectedJob.hoursWorked}h</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600 mb-1">Completed</p>
                    <p className="font-semibold">{selectedJob.dateCompleted}</p>
                  </div>
                </div>
              </div>

              {/* Invoice & Payment */}
              <div className="border-t pt-4">
                <h4 className="font-semibold mb-3">Invoice & Payment</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Invoice #:</span>
                    <span className="font-mono font-bold">{selectedJob.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-slate-600 font-semibold">Total Amount:</span>
                    <span className="font-bold text-lg">{fmtAOA(selectedJob.invoiceTotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Payment Status:</span>
                    <Badge className={`${
                      selectedJob.paymentStatus === 'paid'
                        ? 'bg-green-100 text-green-700'
                        : selectedJob.paymentStatus === 'pending'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-blue-100 text-blue-700'
                    }`}>
                      {selectedJob.paymentStatus === 'credit' ? 'Fleet Account' : selectedJob.paymentStatus}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Notes */}
              {selectedJob.notes && (
                <div className="border-t pt-4">
                  <h4 className="font-semibold mb-2">Notes</h4>
                  <p className="text-sm text-slate-700 bg-blue-50 p-3 rounded">{selectedJob.notes}</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1">
                  <Download className="h-4 w-4 mr-2" />
                  Download Invoice
                </Button>
                <Button variant="outline" className="flex-1">
                  <Download className="h-4 w-4 mr-2" />
                  Download Time Sheet
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
