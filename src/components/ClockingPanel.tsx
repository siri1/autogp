"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import {
  Clock, Play, Pause, StopCircle, Plus, Trash2, AlertCircle,
} from 'lucide-react';

interface ClockingActivity {
  id: number;
  description: string;
  startTime: Date;
  endTime?: Date;
  durationMinutes: number;
  partId?: number;
  partName?: string;
  quantity?: number;
  costPerUnit?: number;
  totalCost?: number;
}

interface ClockingPanelProps {
  jobId: number;
  jobNumber: string;
  technicianName: string;
  vehiclePlate: string;
  frtHours: number;
  onClockingChange?: (clockingData: any) => void;
}

export default function ClockingPanel({
  jobId,
  jobNumber,
  technicianName,
  vehiclePlate,
  frtHours,
  onClockingChange,
}: ClockingPanelProps) {
  const [isClocked, setIsClocked] = useState(false);
  const [clockInTime, setClockInTime] = useState<Date | null>(null);
  const [clockOutTime, setClockOutTime] = useState<Date | null>(null);
  const [activities, setActivities] = useState<ClockingActivity[]>([]);
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [activityDesc, setActivityDesc] = useState('');
  const [currentActivityStartTime, setCurrentActivityStartTime] = useState<Date | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showSummary, setShowSummary] = useState(false);

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isClocked) {
      interval = setInterval(() => {
        setElapsedSeconds(s => s + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isClocked]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleClockIn = () => {
    const now = new Date();
    setClockInTime(now);
    setIsClocked(true);
    setElapsedSeconds(0);
  };

  const handleClockOut = () => {
    const now = new Date();
    setClockOutTime(now);
    setIsClocked(false);
    setShowSummary(true);
  };

  const handleAddActivity = () => {
    if (!activityDesc.trim() || !currentActivityStartTime) return;

    const now = new Date();
    const duration = Math.round((now.getTime() - currentActivityStartTime.getTime()) / 60000);

    const newActivity: ClockingActivity = {
      id: Date.now(),
      description: activityDesc,
      startTime: currentActivityStartTime,
      endTime: now,
      durationMinutes: duration,
    };

    setActivities(prev => [...prev, newActivity]);
    setActivityDesc('');
    setCurrentActivityStartTime(null);
    setShowActivityForm(false);
  };

  const handleStartActivity = () => {
    if (activityDesc.trim()) {
      setCurrentActivityStartTime(new Date());
    }
  };

  const handleDeleteActivity = (id: number) => {
    setActivities(prev => prev.filter(a => a.id !== id));
  };

  const totalMinutes = elapsedSeconds / 60;
  const totalHours = totalMinutes / 60;
  const overageHours = Math.max(0, totalHours - frtHours);
  const activityTotalMinutes = activities.reduce((sum, a) => sum + a.durationMinutes, 0);

  const actualHours = clockOutTime && clockInTime
    ? (clockOutTime.getTime() - clockInTime.getTime()) / (1000 * 60 * 60)
    : totalHours;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <Card className="bg-gradient-to-r from-orange-50 to-amber-50 border-orange-200">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Clock className="h-5 w-5 text-orange-600" />
                Technician Clocking
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                {jobNumber} • {vehiclePlate} • {technicianName}
              </p>
            </div>
            <div className="text-right">
              <div className="text-4xl font-mono font-bold text-orange-600">
                {formatTime(elapsedSeconds)}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {isClocked ? 'Clocked In' : 'Clocked Out'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status Bars */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500 mb-1">FRT Hours</p>
            <p className="text-2xl font-bold text-slate-900">{frtHours.toFixed(1)}h</p>
            <Badge className="mt-2 bg-blue-100 text-blue-700">Allocated</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500 mb-1">Actual Hours</p>
            <p className="text-2xl font-bold text-slate-900">{totalHours.toFixed(2)}h</p>
            <Badge className={`mt-2 ${totalHours <= frtHours ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
              {totalHours <= frtHours ? 'On Track' : 'Overage'}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-slate-500 mb-1">Overage Hours</p>
            <p className={`text-2xl font-bold ${overageHours > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {overageHours.toFixed(2)}h
            </p>
            <Badge className={`mt-2 ${overageHours > 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
              {overageHours > 0 ? `+$${(overageHours * 50).toFixed(2)}` : 'No Charge'}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Clock In/Out Controls */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-3">
            {!isClocked ? (
              <Button
                onClick={handleClockIn}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white h-12 text-base"
              >
                <Play className="h-5 w-5 mr-2" />
                Clock In
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowActivityForm(true)}
                  className="flex-1 h-12"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  Add Activity
                </Button>
                <Button
                  onClick={handleClockOut}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white h-12"
                >
                  <StopCircle className="h-5 w-5 mr-2" />
                  Clock Out
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Activities Log */}
      {activities.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logged Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {activities.map((activity, idx) => (
                <div key={activity.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">{activity.description}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {activity.startTime.toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' })}
                      {' '}→ {activity.endTime?.toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' })}
                      {' '}({activity.durationMinutes} min)
                    </p>
                  </div>
                  {isClocked && (
                    <button
                      onClick={() => handleDeleteActivity(activity.id)}
                      className="text-red-400 hover:text-red-600 ml-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Activity Form Dialog */}
      <Dialog open={showActivityForm} onOpenChange={setShowActivityForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Activity</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-2">
                What did you do?
              </label>
              <textarea
                value={activityDesc}
                onChange={e => setActivityDesc(e.target.value)}
                placeholder="e.g., Replaced brake pads, Tested braking system..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                rows={3}
              />
            </div>
            <div className="bg-blue-50 p-3 rounded-lg flex gap-2">
              <AlertCircle className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-xs text-blue-700">
                Time will be tracked from when you click Start Activity until this activity is saved.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setActivityDesc('');
                setCurrentActivityStartTime(null);
                setShowActivityForm(false);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleStartActivity}
              className="bg-orange-600 hover:bg-orange-700 text-white"
              disabled={!activityDesc.trim()}
            >
              <Clock className="h-4 w-4 mr-1" />
              Start Activity
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clock Out Summary */}
      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clocking Summary</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Summary Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 p-4 rounded-lg">
                <p className="text-xs text-slate-500 mb-1">Clock In</p>
                <p className="font-mono text-sm font-semibold">
                  {clockInTime?.toLocaleTimeString('pt-AO')}
                </p>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg">
                <p className="text-xs text-slate-500 mb-1">Clock Out</p>
                <p className="font-mono text-sm font-semibold">
                  {clockOutTime?.toLocaleTimeString('pt-AO')}
                </p>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-xs text-slate-500 mb-1">FRT Hours</p>
                <p className="text-xl font-bold text-blue-700">{frtHours.toFixed(1)}h</p>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg">
                <p className="text-xs text-slate-500 mb-1">Actual Hours Worked</p>
                <p className="text-xl font-bold text-slate-900">{actualHours.toFixed(2)}h</p>
              </div>
            </div>

            {/* Overage Calculation */}
            {overageHours > 0 && (
              <div className="bg-orange-50 border border-orange-200 p-4 rounded-lg">
                <p className="text-sm font-semibold text-slate-900 mb-2">Extra Hours Billable</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-orange-600">{overageHours.toFixed(2)}h</span>
                  <span className="text-sm text-slate-600">@ $50/hour</span>
                </div>
                <p className="text-lg font-bold text-orange-600 mt-2">
                  Extra Charge: ${(overageHours * 50).toFixed(2)}
                </p>
              </div>
            )}

            {/* Activities Summary */}
            {activities.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-slate-900 mb-2">Activities Logged</p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {activities.map(a => (
                    <div key={a.id} className="text-xs text-slate-600 flex justify-between">
                      <span>{a.description}</span>
                      <span className="text-slate-400">{a.durationMinutes} min</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowSummary(false);
                setIsClocked(false);
                setClockInTime(null);
                setClockOutTime(null);
                setActivities([]);
                setElapsedSeconds(0);
              }}
            >
              Continue Working
            </Button>
            <Button
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => {
                // Save clocking data
                const clockingData = {
                  jobId,
                  technicianName,
                  vehiclePlate,
                  clockInTime,
                  clockOutTime,
                  totalMinutes: Math.round(elapsedSeconds / 60),
                  totalHours: actualHours,
                  frtHours,
                  overageHours,
                  activities: activities.map(a => ({
                    description: a.description,
                    startTime: a.startTime.toISOString(),
                    endTime: a.endTime?.toISOString(),
                    durationMinutes: a.durationMinutes,
                  })),
                };

                if (onClockingChange) {
                  onClockingChange(clockingData);
                }

                // Reset state
                setShowSummary(false);
                setIsClocked(false);
                setClockInTime(null);
                setClockOutTime(null);
                setActivities([]);
                setElapsedSeconds(0);
              }}
            >
              Confirm & Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
