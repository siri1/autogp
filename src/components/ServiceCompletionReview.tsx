"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, AlertCircle, Wrench } from 'lucide-react';
import { useState } from 'react';
import type { VehicleInService } from '@/components/VehiclesInService';

interface ServiceCompletionReviewProps {
  open: boolean;
  vehicle: VehicleInService | null;
  onClose: () => void;
  onApprove: (notes: string) => void;
  onRework: (notes: string) => void;
}

export default function ServiceCompletionReview({
  open,
  vehicle,
  onClose,
  onApprove,
  onRework,
}: ServiceCompletionReviewProps) {
  const [reviewNotes, setReviewNotes] = useState('');
  const [action, setAction] = useState<'approve' | 'rework' | null>(null);

  if (!vehicle) return null;

  const handleApprove = () => {
    onApprove(reviewNotes);
    setReviewNotes('');
    setAction(null);
    onClose();
  };

  const handleRework = () => {
    onRework(reviewNotes);
    setReviewNotes('');
    setAction(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-orange-600" />
            Service Completion Review
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Vehicle Summary */}
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-600 mb-1">Vehicle</p>
                  <p className="font-semibold">{vehicle.make} {vehicle.model}</p>
                  <p className="font-mono text-sm text-slate-600">{vehicle.plate}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 mb-1">Owner</p>
                  <p className="font-semibold">{vehicle.ownerName}</p>
                  <p className="text-sm text-slate-600">{vehicle.ownerPhone}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 mb-1">Technician</p>
                  <p className="font-semibold">{vehicle.technicianName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 mb-1">Service Type</p>
                  <p className="font-semibold">{vehicle.serviceType}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Completion Checklist */}
          <div className="space-y-3">
            <h3 className="font-semibold text-slate-900">QC Verification Checklist</h3>
            <div className="space-y-2">
              <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
                <input type="checkbox" className="w-4 h-4 accent-green-600" defaultChecked />
                <span className="text-sm">All job items completed</span>
              </label>
              <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
                <input type="checkbox" className="w-4 h-4 accent-green-600" defaultChecked />
                <span className="text-sm">Quality standards met</span>
              </label>
              <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
                <input type="checkbox" className="w-4 h-4 accent-green-600" defaultChecked />
                <span className="text-sm">Test drive completed</span>
              </label>
              <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
                <input type="checkbox" className="w-4 h-4 accent-green-600" defaultChecked />
                <span className="text-sm">Vehicle cleaned</span>
              </label>
              <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
                <input type="checkbox" className="w-4 h-4 accent-green-600" defaultChecked />
                <span className="text-sm">Documentation complete</span>
              </label>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-900">
              Review Notes (Optional)
            </label>
            <textarea
              value={reviewNotes}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReviewNotes(e.target.value)}
              placeholder="e.g., All items verified. Vehicle cleaned and ready. Test drive OK."
              className="w-full min-h-24 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
            />
          </div>

          {/* Decision Display */}
          {action && (
            <div className={`p-4 rounded-lg ${
              action === 'approve'
                ? 'bg-green-50 border border-green-200'
                : 'bg-amber-50 border border-amber-200'
            }`}>
              <div className="flex items-start gap-3">
                {action === 'approve' ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-green-900">Service Approved</p>
                      <p className="text-sm text-green-700">This vehicle will be marked ready for pickup and moved to completed jobs.</p>
                    </div>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-amber-900">Rework Required</p>
                      <p className="text-sm text-amber-700">This vehicle will return to the technician for additional work. A new clocking session will begin.</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={action === 'rework' ? 'outline' : 'default'}
            onClick={() => setAction(action === 'rework' ? null : 'rework')}
            className={action === 'rework' ? 'border-amber-300 text-amber-700' : ''}
          >
            <Wrench className="h-4 w-4 mr-2" />
            Needs Rework
          </Button>
          <Button
            onClick={() => setAction(action === 'approve' ? null : 'approve')}
            className={action === 'approve' ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-slate-300 text-slate-500 cursor-not-allowed'}
            disabled={action !== 'approve'}
          >
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Approve & Complete
          </Button>
        </DialogFooter>

        {/* Quick Actions */}
        {!action && (
          <div className="mt-4 pt-4 border-t flex gap-2 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              className="border-green-300 text-green-700 hover:bg-green-50"
              onClick={() => {
                setReviewNotes('All items verified. Vehicle cleaned and ready. Test drive OK.');
                setAction('approve');
              }}
            >
              Quick Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
              onClick={() => {
                setReviewNotes('Item not completed - returned to technician.');
                setAction('rework');
              }}
            >
              Quick Rework
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
