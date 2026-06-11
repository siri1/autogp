'use client';

import React, { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import type { Appointment } from './AppointmentBooking';

export interface DamageMarker {
  id: string;
  zone: string;
  type: 'scratch' | 'dent' | 'crack' | 'break' | 'dent-deep' | 'scratch-deep' | 'discoloration' | 'other';
  severity: 'minor' | 'moderate' | 'severe';
  notes: string;
}

// Car zone polygon definitions (SVG viewBox="-18 0 256 475")
const CAR_ZONES = [
  { id: 'front-bumper', points: '65,2 155,2 170,22 50,22', label: 'Front Bumper' },
  { id: 'fl-fender', points: '10,30 50,22 48,150 10,145', label: 'Front-Left Fender' },
  { id: 'hood', points: '50,22 170,22 170,150 50,150', label: 'Hood' },
  { id: 'fr-fender', points: '210,30 170,22 172,150 210,145', label: 'Front-Right Fender' },
  { id: 'windscreen', points: '50,150 170,150 165,188 55,188', label: 'Windscreen' },
  { id: 'fl-door', points: '8,150 50,150 50,330 8,325', label: 'Front-Left Door' },
  { id: 'roof', points: '55,188 165,188 165,312 55,312', label: 'Roof' },
  { id: 'fr-door', points: '212,150 170,150 170,330 212,325', label: 'Front-Right Door' },
  { id: 'rear-window', points: '55,312 165,312 170,350 50,350', label: 'Rear Window' },
  { id: 'rl-quarter', points: '8,325 50,330 50,435 8,430', label: 'Rear-Left Quarter' },
  { id: 'trunk', points: '50,350 170,350 172,435 48,435', label: 'Trunk' },
  { id: 'rr-quarter', points: '212,325 170,330 170,435 212,430', label: 'Rear-Right Quarter' },
  { id: 'rear-bumper', points: '50,435 170,435 157,455 63,455', label: 'Rear Bumper' },
];

const TIRE_ZONES = [
  { id: 'tyre-fl', cx: -7, cy: 82, label: 'Front-Left Tire' },
  { id: 'tyre-fr', cx: 227, cy: 82, label: 'Front-Right Tire' },
  { id: 'tyre-rl', cx: -7, cy: 375, label: 'Rear-Left Tire' },
  { id: 'tyre-rr', cx: 227, cy: 375, label: 'Rear-Right Tire' },
];

const DAMAGE_TYPES = [
  { value: 'scratch', label: 'Scratch' },
  { value: 'dent', label: 'Dent' },
  { value: 'crack', label: 'Crack' },
  { value: 'break', label: 'Break' },
  { value: 'other', label: 'Other' },
];

const DAMAGE_SEVERITIES = [
  { value: 'minor', label: 'Minor', color: 'bg-yellow-100' },
  { value: 'moderate', label: 'Moderate', color: 'bg-orange-100' },
  { value: 'severe', label: 'Severe', color: 'bg-red-100' },
];

interface VehicleDefectMarkingProps {
  appointment: Appointment;
  onComplete: (markers: DamageMarker[]) => void;
  onCancel: () => void;
}

export default function VehicleDefectMarking({
  appointment,
  onComplete,
  onCancel,
}: VehicleDefectMarkingProps) {
  const [markers, setMarkers] = useState<DamageMarker[]>([]);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [damageForm, setDamageForm] = useState<{ type: DamageMarker['type']; severity: DamageMarker['severity']; notes: string }>({
    type: 'scratch',
    severity: 'minor',
    notes: '',
  });

  const addMarker = useCallback(() => {
    if (!selectedZone) return;

    const newMarker: DamageMarker = {
      id: `damage-${Date.now()}`,
      zone: selectedZone,
      type: damageForm.type,
      severity: damageForm.severity,
      notes: damageForm.notes,
    };

    setMarkers(prev => [...prev, newMarker]);
    setDamageForm({ type: 'scratch', severity: 'minor', notes: '' });
    setSelectedZone(null);
  }, [selectedZone, damageForm]);

  const removeMarker = (id: string) => {
    setMarkers(prev => prev.filter(m => m.id !== id));
  };

  const getZoneLabel = (zoneId: string): string => {
    const zone = CAR_ZONES.find(z => z.id === zoneId) || TIRE_ZONES.find(z => z.id === zoneId);
    return zone?.label || zoneId;
  };

  const getSeverityColor = (severity: DamageMarker['severity']): string => {
    switch (severity) {
      case 'minor': return 'bg-yellow-100 text-yellow-800';
      case 'moderate': return 'bg-orange-100 text-orange-800';
      case 'severe': return 'bg-red-100 text-red-800';
    }
  };

  const worstSeverity = (zoneId: string): DamageMarker['severity'] | null => {
    const zoneMarkers = markers.filter(m => m.zone === zoneId);
    if (zoneMarkers.length === 0) return null;

    const severities = ['severe', 'moderate', 'minor'] as const;
    for (const sev of severities) {
      if (zoneMarkers.some(m => m.severity === sev)) return sev;
    }
    return null;
  };

  const getFill = (zoneId: string): string => {
    if (selectedZone === zoneId) return '#bfdbfe'; // blue-200
    const severity = worstSeverity(zoneId);
    if (severity === 'severe') return '#fecaca'; // red-200
    if (severity === 'moderate') return '#fed7aa'; // orange-200
    if (severity === 'minor') return '#fef08a'; // yellow-200
    return '#f1f5f9'; // slate-100
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-6">
        {/* Vehicle Diagram */}
        <div className="col-span-2">
          <div className="border rounded-lg p-4 bg-slate-50">
            <h3 className="font-semibold text-slate-900 mb-3">Vehicle Diagram</h3>
            <p className="text-xs text-slate-600 mb-3">Click on vehicle areas to mark damage</p>

            <svg viewBox="-18 0 256 475" className="w-full border border-slate-300 rounded bg-white cursor-crosshair">
              {/* Car body zones */}
              {CAR_ZONES.map(zone => (
                <polygon
                  key={zone.id}
                  points={zone.points}
                  fill={getFill(zone.id)}
                  stroke={selectedZone === zone.id ? '#3b82f6' : '#cbd5e1'}
                  strokeWidth="1"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedZone(zone.id)}
                  className="hover:opacity-80 transition-opacity"
                />
              ))}

              {/* Tire zones */}
              {TIRE_ZONES.map(zone => (
                <ellipse
                  key={zone.id}
                  cx={zone.cx}
                  cy={zone.cy}
                  rx="10"
                  ry="27"
                  fill={getFill(zone.id)}
                  stroke={selectedZone === zone.id ? '#3b82f6' : '#cbd5e1'}
                  strokeWidth="1"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedZone(zone.id)}
                  className="hover:opacity-80 transition-opacity"
                />
              ))}

              {/* Zone labels - mark marked zones with indicator */}
              {markers.map(marker => {
                const zone = CAR_ZONES.find(z => z.id === marker.zone);
                if (!zone) return null;
                const points = zone.points.split(' ');
                const firstPoint = points[0].split(',');
                const x = parseInt(firstPoint[0]);
                const y = parseInt(firstPoint[1]);
                return (
                  <circle
                    key={`marker-${marker.id}`}
                    cx={x}
                    cy={y}
                    r="3"
                    fill={marker.severity === 'severe' ? '#dc2626' : marker.severity === 'moderate' ? '#f97316' : '#eab308'}
                    stroke="white"
                    strokeWidth="1"
                    pointerEvents="none"
                  />
                );
              })}
            </svg>
          </div>

          {/* Selected Zone Info */}
          {selectedZone && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm font-semibold text-blue-900">
                Selected: {getZoneLabel(selectedZone)}
              </p>
            </div>
          )}
        </div>

        {/* Damage Form */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Damage Type</label>
            <select
              value={damageForm.type}
              onChange={e => setDamageForm(prev => ({ ...prev, type: e.target.value as any }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {DAMAGE_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Severity</label>
            <div className="flex gap-2">
              {DAMAGE_SEVERITIES.map(s => (
                <button
                  key={s.value}
                  onClick={() => setDamageForm(prev => ({ ...prev, severity: s.value as any }))}
                  className={`flex-1 px-3 py-2 rounded text-sm font-medium transition-colors ${
                    damageForm.severity === s.value
                      ? `${s.color} border-2 border-current`
                      : `${s.color} border border-transparent opacity-50`
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Notes (Optional)</label>
            <textarea
              value={damageForm.notes}
              onChange={e => setDamageForm(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="e.g., Deep scratch near handle..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm h-20"
            />
          </div>

          <Button
            onClick={addMarker}
            disabled={!selectedZone}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Damage
          </Button>
        </div>
      </div>

      {/* Damage List */}
      {markers.length > 0 && (
        <div className="border-t pt-4">
          <h3 className="font-semibold text-slate-900 mb-3">Marked Damage ({markers.length})</h3>
          <div className="space-y-2">
            {markers.map(marker => (
              <div key={marker.id} className={`flex items-start justify-between p-3 rounded-lg ${getSeverityColor(marker.severity)}`}>
                <div>
                  <p className="text-sm font-medium">{getZoneLabel(marker.zone)}</p>
                  <p className="text-xs opacity-75">
                    {DAMAGE_TYPES.find(t => t.value === marker.type)?.label} • {marker.severity}
                  </p>
                  {marker.notes && <p className="text-xs mt-1 opacity-75">{marker.notes}</p>}
                </div>
                <button
                  onClick={() => removeMarker(marker.id)}
                  className="p-1 hover:bg-black/10 rounded"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Banner */}
      <div className="flex gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-700">
          Document all pre-existing damage before vehicle reception. This protects both customer and workshop.
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-end border-t pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          onClick={() => onComplete(markers)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          Continue to Reception Sheet
        </Button>
      </div>
    </div>
  );
}
