'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, Clock, Wrench } from 'lucide-react';

interface JobCardPreviewModalProps {
  jobId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function JobCardPreviewModal({
  jobId,
  isOpen,
  onClose,
}: JobCardPreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !jobId) return;

    const fetchJob = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`/api/jobs/${jobId}`);

        if (!response.ok) {
          throw new Error('Failed to load job details');
        }

        const result = await response.json();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchJob();
  }, [isOpen, jobId]);

  const fmtAOA = (value: number) => {
    try {
      return `AOA ${value.toLocaleString('pt-AO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    } catch {
      return `AOA ${value.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
  };

  const fmtTime = (date: string | Date) => {
    const d = new Date(date);
    return d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  const fmtDate = (date: string | Date) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-GB');
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">
            Job Card Preview - Pre-Invoice Review
          </DialogTitle>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 p-4 rounded text-red-800">
            <p className="font-semibold">Error loading job details</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
        )}

        {data && (
          <div className="space-y-6">
            {/* Job Header */}
            <Card>
              <CardHeader>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-600">Job Number</p>
                    <p className="font-mono font-bold text-lg">
                      {data.job.jobNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">Customer</p>
                    <p className="font-semibold">{data.job.customerName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">Vehicle</p>
                    <p className="font-semibold">
                      {data.job.vehicleMake} {data.job.vehicleModel}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-600">Plate</p>
                    <p className="font-mono font-semibold">
                      {data.job.vehiclePlate}
                    </p>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {/* Parts Section */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Wrench className="h-5 w-5" />
                  Parts Used
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.job.items && data.job.items.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 border-b">
                        <tr>
                          <th className="px-3 py-2 text-left">Part</th>
                          <th className="px-3 py-2 text-center">Qty</th>
                          <th className="px-3 py-2 text-right">Unit Price</th>
                          <th className="px-3 py-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.job.items
                          .filter((item: any) => !item.isLabor)
                          .map((item: any) => (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2">
                                <div>
                                  <p className="font-medium">{item.description}</p>
                                  <p className="text-xs text-slate-600">
                                    {item.partNumber || 'N/A'}
                                  </p>
                                </div>
                              </td>
                              <td className="px-3 py-2 text-center">
                                {item.quantity}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {fmtAOA(item.unitPrice || 0)}
                              </td>
                              <td className="px-3 py-2 text-right font-bold">
                                {fmtAOA(item.total || 0)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-slate-500 text-sm">No parts recorded</p>
                )}
              </CardContent>
            </Card>

            {/* Labour Section */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Labour Operations</CardTitle>
              </CardHeader>
              <CardContent>
                {data.job.items &&
                data.job.items.filter((i: any) => i.isLabor).length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 border-b">
                        <tr>
                          <th className="px-3 py-2 text-left">Description</th>
                          <th className="px-3 py-2 text-center">Quoted Hrs</th>
                          <th className="px-3 py-2 text-right">Rate</th>
                          <th className="px-3 py-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.job.items
                          .filter((item: any) => item.isLabor)
                          .map((item: any) => (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-medium">
                                {item.description}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {item.estimatedHours || '—'}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {fmtAOA(item.unitPrice || 0)}/hr
                              </td>
                              <td className="px-3 py-2 text-right font-bold">
                                {fmtAOA(item.total || 0)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-slate-500 text-sm">No labour recorded</p>
                )}
              </CardContent>
            </Card>

            {/* Clocking Records */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Clocking Records
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.clockEntries && data.clockEntries.length > 0 ? (
                  <div className="space-y-4">
                    {data.clockEntries.map((entry: any) => {
                      const hours = entry.clockOutTime
                        ? (new Date(entry.clockOutTime).getTime() -
                            new Date(entry.clockInTime).getTime()) /
                          (1000 * 60 * 60)
                        : null;

                      return (
                        <div
                          key={entry.id}
                          className="border rounded-lg p-3 bg-slate-50"
                        >
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            <div>
                              <p className="text-xs text-slate-600">
                                Technician
                              </p>
                              <p className="font-semibold">
                                {entry.technicianName}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-600">Date</p>
                              <p className="font-semibold">
                                {fmtDate(entry.clockInTime)}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-600">
                                Clock In
                              </p>
                              <p className="font-mono">
                                {fmtTime(entry.clockInTime)}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-600">
                                Clock Out
                              </p>
                              <p className="font-mono">
                                {entry.clockOutTime
                                  ? fmtTime(entry.clockOutTime)
                                  : '—'}
                              </p>
                            </div>
                            {hours !== null && (
                              <div className="col-span-2">
                                <p className="text-xs text-slate-600">
                                  Total Hours
                                </p>
                                <p className="text-lg font-bold text-blue-700">
                                  {hours.toFixed(2)} hours
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-500 text-sm">
                    No clocking records
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Hours Comparison & Warning */}
            <Card
              className={
                data.summary.hasHoursMismatch
                  ? 'border-amber-200 bg-amber-50'
                  : ''
              }
            >
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  {data.summary.hasHoursMismatch && (
                    <AlertCircle className="h-5 w-5 text-amber-600" />
                  )}
                  Hours Verification
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="p-3 bg-white rounded border">
                    <p className="text-xs text-slate-600">
                      Quoted Labour Hours
                    </p>
                    <p className="text-2xl font-bold text-slate-900">
                      {data.summary.quotedLabourHours.toFixed(2)}
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded border">
                    <p className="text-xs text-slate-600">
                      Total Clocked Hours
                    </p>
                    <p className="text-2xl font-bold text-slate-900">
                      {data.summary.totalClockingHours.toFixed(2)}
                    </p>
                  </div>
                </div>

                {data.summary.hasHoursMismatch && (
                  <div className="mt-4 p-3 bg-amber-100 border border-amber-300 rounded text-amber-900 text-sm">
                    <p className="font-semibold flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      Hours Mismatch Detected
                    </p>
                    <p className="mt-1">
                      Clocked hours (
                      {data.summary.totalClockingHours.toFixed(2)}h) differ
                      from quoted (
                      {data.summary.quotedLabourHours.toFixed(2)}h) by{' '}
                      <strong>{data.summary.hoursDifference.toFixed(2)} hours</strong>.
                    </p>
                    <p className="mt-1 text-xs">
                      Please review the clocking records above and reconcile
                      before confirming invoice.
                    </p>
                  </div>
                )}

                {!data.summary.hasHoursMismatch && (
                  <div className="mt-4 p-3 bg-green-100 border border-green-300 rounded text-green-900 text-sm">
                    <p className="font-semibold">✓ Hours verified</p>
                    <p className="mt-1">
                      Clocked hours match quoted labour within tolerance.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close & Return to Invoice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
