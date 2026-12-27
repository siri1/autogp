'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

interface User {
  id: number;
  name: string;
  employeeNumber?: string;
  mechanicProfile?: {
    specialisations?: string[];
  };
}

interface Job {
  id: number;
  jobNumber: string;
  vehicleId: number;
  vehicle?: {
    id: number;
    plate: string;
    make: string;
    model: string;
  };
}

interface ClockInModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onClockIn?: (result: any) => void;
  mechanics?: User[];
  jobs?: Job[];
}

export default function ClockInModal({
  isOpen,
  onOpenChange,
  onClockIn,
  mechanics = [],
  jobs = []
}: ClockInModalProps) {
  const [selectedMechanic, setSelectedMechanic] = useState<string>('');
  const [selectedJob, setSelectedJob] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [availableMechanics, setAvailableMechanics] = useState<User[]>(mechanics);
  const [availableJobs, setAvailableJobs] = useState<Job[]>(jobs);

  // Load available mechanics on mount
  useEffect(() => {
    if (isOpen && availableMechanics.length === 0) {
      fetchMechanics();
    }
  }, [isOpen]);

  // Load available jobs on mount
  useEffect(() => {
    if (isOpen && availableJobs.length === 0) {
      fetchJobs();
    }
  }, [isOpen]);

  const fetchMechanics = async () => {
    try {
      const response = await fetch('/api/mechanics?active=true');
      if (!response.ok) return;
      const data = await response.json();
      setAvailableMechanics(data);
    } catch (err) {
      console.error('Failed to fetch mechanics:', err);
    }
  };

  const fetchJobs = async () => {
    try {
      // This endpoint doesn't exist yet, so we'll handle it gracefully
      const response = await fetch('/api/jobs?status=ORDEM_SERVICO');
      if (!response.ok) return;
      const data = await response.json();
      setAvailableJobs(Array.isArray(data) ? data : data.data ?? []);
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMechanic || !selectedJob) {
      toast.error('Please select mechanic and job');
      return;
    }

    setLoading(true);
    try {
      const mechanicId = parseInt(selectedMechanic);
      const job = availableJobs.find((j) => j.id === parseInt(selectedJob));

      if (!job || !job.vehicle) {
        toast.error('Job or vehicle not found');
        return;
      }

      const response = await fetch('/api/clocking/clock-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mechanicId,
          jobId: job.id,
          vehicleId: job.vehicle.id,
          notes: notes || null
        })
      });

      if (!response.ok) {
        const error = await response.json();
        toast.error(error.error || 'Clock-in failed');
        return;
      }

      const result = await response.json();
      if (result.success) {
        toast.success(
          `${availableMechanics.find((m) => m.id === mechanicId)?.name} clocked in`
        );
        setSelectedMechanic('');
        setSelectedJob('');
        setNotes('');
        onOpenChange(false);
        onClockIn?.(result);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Error: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clock In Mechanic</DialogTitle>
          <DialogDescription>
            Select a mechanic and job to start tracking time
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Mechanic Selection */}
          <div className="space-y-2">
            <Label htmlFor="mechanic">Mechanic</Label>
            <Select
              value={selectedMechanic}
              onValueChange={setSelectedMechanic}
            >
              <SelectTrigger id="mechanic">
                <SelectValue placeholder="Select mechanic" />
              </SelectTrigger>
              <SelectContent>
                {availableMechanics.map((mechanic) => (
                  <SelectItem
                    key={mechanic.id}
                    value={mechanic.id.toString()}
                  >
                    {mechanic.name}
                    {mechanic.employeeNumber && ` (${mechanic.employeeNumber})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Job Selection */}
          <div className="space-y-2">
            <Label htmlFor="job">Job</Label>
            <Select value={selectedJob} onValueChange={setSelectedJob}>
              <SelectTrigger id="job">
                <SelectValue placeholder="Select job" />
              </SelectTrigger>
              <SelectContent>
                {availableJobs.map((job) => (
                  <SelectItem key={job.id} value={job.id.toString()}>
                    {job.jobNumber}
                    {job.vehicle && ` - ${job.vehicle.plate}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              placeholder="e.g., Starting brake job..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={loading}
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-2 justify-end pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Clocking in...' : 'Clock In'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
