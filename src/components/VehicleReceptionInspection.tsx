'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Trash2, Plus, CheckCircle2 } from 'lucide-react';
import type { Appointment } from './AppointmentBooking';
import { FUEL_LEVELS } from '@/lib/vehicle-inspection';

// Fuel Gauge Component
function FuelGaugeSelector({ level, onChange }: { level: string; onChange: (l: string) => void }) {
  const idx = FUEL_LEVELS.indexOf(level as typeof FUEL_LEVELS[number]);
  const safeIdx = idx < 0 ? 2 : idx;

  const cx = 50, cy = 50, r = 38;
  const angleDeg = 180 - (safeIdx / 4) * 180;
  const angleRad = (angleDeg * Math.PI) / 180;
  const nx = cx + r * Math.cos(angleRad);
  const ny = cy - r * Math.sin(angleRad);

  const dec = () => onChange(FUEL_LEVELS[Math.max(0, safeIdx - 1)]);
  const inc = () => onChange(FUEL_LEVELS[Math.min(4, safeIdx + 1)]);

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={dec}
        disabled={safeIdx === 0}
        aria-label="Decrease fuel level"
        className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 hover:bg-slate-300 disabled:opacity-40 flex items-center justify-center font-bold text-lg flex-shrink-0 transition-colors"
      >
        −
      </button>

      <div className="flex-1 min-w-0 h-16">
        <svg viewBox="0 0 100 60" className="w-full h-full">
          <rect x="1" y="1" width="98" height="58" rx="8" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1" />
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${(cx + r * Math.cos((135 * Math.PI) / 180)).toFixed(1)} ${(cy - r * Math.sin((135 * Math.PI) / 180)).toFixed(1)}`}
            fill="none" stroke="#fca5a5" strokeWidth="4" opacity="0.6"
          />
          <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx + r} ${cy}`} fill="none" stroke="#cbd5e1" strokeWidth="2" />

          {[0, 1, 2, 3, 4].map(i => {
            const a = (180 - (i / 4) * 180) * Math.PI / 180;
            const x1 = (cx + (r - 5) * Math.cos(a)).toFixed(1);
            const y1 = (cy - (r - 5) * Math.sin(a)).toFixed(1);
            const x2 = (cx + r * Math.cos(a)).toFixed(1);
            const y2 = (cy - r * Math.sin(a)).toFixed(1);
            return (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={i === 0 ? '#ef4444' : '#94a3b8'}
                strokeWidth={i === 0 || i === 4 ? '1.5' : '1'}
                strokeLinecap="round"
              />
            );
          })}

          <line x1={cx} y1={cy} x2={nx.toFixed(1)} y2={ny.toFixed(1)}
            stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="2.5" fill="#1e293b" />

          <text x="4" y={cy + 8} fontSize="9" fontWeight="600" fill="#ef4444">E</text>
          <text x="96" y={cy + 8} fontSize="9" fontWeight="600" fill="#1e293b" textAnchor="end">F</text>
        </svg>
      </div>

      <button
        type="button"
        onClick={inc}
        disabled={safeIdx === 4}
        aria-label="Increase fuel level"
        className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 hover:bg-slate-300 disabled:opacity-40 flex items-center justify-center font-bold text-lg flex-shrink-0 transition-colors"
      >
        +
      </button>
    </div>
  );
}

export interface DamageMarker {
  id: string;
  zone: string;
  type: 'scratch' | 'dent' | 'crack' | 'break' | 'dent-deep' | 'scratch-deep' | 'discoloration' | 'other';
  severity: 'minor' | 'moderate' | 'severe';
  notes: string;
}

const CAR_ZONES = [
  { id: 'front-bumper', points: '65,2 155,2 170,22 50,22', label: 'Capô' },
  { id: 'fl-fender', points: '10,30 50,22 48,150 10,145', label: 'Ala Esq' },
  { id: 'hood', points: '50,22 170,22 170,150 50,150', label: 'Capô' },
  { id: 'fr-fender', points: '210,30 170,22 172,150 210,145', label: 'Ala Dir' },
  { id: 'windscreen', points: '50,150 170,150 165,188 55,188', label: 'Pára-brisas' },
  { id: 'fl-door', points: '8,150 50,150 50,330 8,325', label: 'Porta Esq' },
  { id: 'roof', points: '55,188 165,188 165,312 55,312', label: 'Tejadilho' },
  { id: 'fr-door', points: '212,150 170,150 170,330 212,325', label: 'Porta Dir' },
  { id: 'rear-window', points: '55,312 165,312 170,350 50,350', label: 'Janela Traseira' },
  { id: 'rl-quarter', points: '8,325 50,330 50,435 8,430', label: 'Quarto Esq' },
  { id: 'trunk', points: '50,350 170,350 172,435 48,435', label: 'Mala' },
  { id: 'rr-quarter', points: '212,325 170,330 170,435 212,430', label: 'Quarto Dir' },
  { id: 'rear-bumper', points: '50,435 170,435 157,455 63,455', label: 'Pára-choques' },
];

const TIRE_ZONES = [
  { id: 'tyre-fl', cx: -7, cy: 82, label: 'Pneu Dianteiro Esq' },
  { id: 'tyre-fr', cx: 227, cy: 82, label: 'Pneu Dianteiro Dir' },
  { id: 'tyre-rl', cx: -7, cy: 375, label: 'Pneu Traseiro Esq' },
  { id: 'tyre-rr', cx: 227, cy: 375, label: 'Pneu Traseiro Dir' },
];

const DAMAGE_TYPES = [
  { value: 'scratch', label: 'Arranhão' },
  { value: 'dent', label: 'Amassado' },
  { value: 'crack', label: 'Partido' },
  { value: 'break', label: 'Quebrado' },
  { value: 'discoloration', label: 'Oxidado' },
  { value: 'other', label: 'Outro' },
];

const DAMAGE_SEVERITIES = [
  { value: 'minor', label: 'Menor', color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  { value: 'moderate', label: 'Moderado', color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'severe', label: 'Grave', color: 'bg-red-50 text-red-700 border-red-200' },
];

interface VehicleReceptionInspectionProps {
  appointment: Appointment;
  onComplete: (data: {
    damageMarkers: DamageMarker[];
    mileageOnArrival: number;
    fuelLevel: string;
  }) => Promise<void>;
  onCancel: () => void;
}

export default function VehicleReceptionInspection({
  appointment,
  onComplete,
  onCancel,
}: VehicleReceptionInspectionProps) {
  const [markers, setMarkers] = useState<DamageMarker[]>([]);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [mileage, setMileage] = useState('');
  const [fuelLevel, setFuelLevel] = useState('1/2');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [damageForm, setDamageForm] = useState({
    type: 'scratch' as const,
    severity: 'minor' as const,
    notes: '',
  });

  const getZoneLabel = (zoneId: string) => {
    const zone = CAR_ZONES.find(z => z.id === zoneId) || TIRE_ZONES.find(z => z.id === zoneId);
    return zone?.label || zoneId;
  };

  const worstSeverity = (zoneId: string) => {
    const zoneMarkers = markers.filter(m => m.zone === zoneId);
    if (zoneMarkers.length === 0) return null;
    const severities = ['severe', 'moderate', 'minor'] as const;
    for (const sev of severities) {
      if (zoneMarkers.some(m => m.severity === sev)) return sev;
    }
    return null;
  };

  const getFill = (zoneId: string) => {
    if (selectedZone === zoneId) return '#bfdbfe';
    const severity = worstSeverity(zoneId);
    if (severity === 'severe') return '#fecaca';
    if (severity === 'moderate') return '#fed7aa';
    if (severity === 'minor') return '#fef08a';
    return '#f1f5f9';
  };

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

  const canSubmit = useMemo(() => {
    return mileage.trim() !== '' && parseInt(mileage) >= 0 && fuelLevel;
  }, [mileage, fuelLevel]);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      await onComplete({
        damageMarkers: markers,
        mileageOnArrival: parseInt(mileage),
        fuelLevel,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex-shrink-0 border-b bg-gradient-to-r from-slate-50 to-slate-100 px-6 py-4">
        <h2 className="text-xl font-bold text-slate-900">Ficha de Recepção</h2>
        <p className="text-sm text-slate-600 mt-1">
          {appointment.appointmentNumber} • {appointment.vehicleMake} {appointment.vehicleModel} ({appointment.vehiclePlate})
        </p>
      </div>

      {/* Content - Scrollable */}
      <div className="flex-1 overflow-y-auto">
        <div className="space-y-4 p-6">
          {/* Info Banner */}
          <div className="flex gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
            <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <span>Marque todos os danos pré-existentes. Isto protege o cliente e a oficina.</span>
          </div>

          {/* Two-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Damage Diagram - Spans 2 columns on desktop */}
            <div className="lg:col-span-2">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Diagrama de Danos</CardTitle>
                  <p className="text-xs text-slate-600 mt-1">Clique para selecionar uma área</p>
                </CardHeader>
                <CardContent>
                  <div className="border rounded-lg bg-slate-50 p-3">
                    <svg viewBox="-18 0 256 475" className="w-full border border-slate-200 rounded bg-white cursor-pointer">
                      {CAR_ZONES.map(zone => (
                        <polygon
                          key={zone.id}
                          points={zone.points}
                          fill={getFill(zone.id)}
                          stroke={selectedZone === zone.id ? '#3b82f6' : '#cbd5e1'}
                          strokeWidth={selectedZone === zone.id ? '2' : '1'}
                          onClick={() => setSelectedZone(zone.id)}
                          className="hover:opacity-80 transition-opacity"
                          style={{ cursor: 'pointer' }}
                        />
                      ))}
                      {TIRE_ZONES.map(zone => (
                        <ellipse
                          key={zone.id}
                          cx={zone.cx}
                          cy={zone.cy}
                          rx="10"
                          ry="27"
                          fill={getFill(zone.id)}
                          stroke={selectedZone === zone.id ? '#3b82f6' : '#cbd5e1'}
                          strokeWidth={selectedZone === zone.id ? '2' : '1'}
                          onClick={() => setSelectedZone(zone.id)}
                          className="hover:opacity-80 transition-opacity"
                          style={{ cursor: 'pointer' }}
                        />
                      ))}
                      {markers.map(marker => {
                        const zone = CAR_ZONES.find(z => z.id === marker.zone);
                        if (!zone) return null;
                        const points = zone.points.split(' ');
                        const firstPoint = points[0].split(',');
                        const x = parseInt(firstPoint[0]);
                        const y = parseInt(firstPoint[1]);
                        const colors = {
                          minor: '#eab308',
                          moderate: '#f97316',
                          severe: '#dc2626',
                        };
                        return (
                          <circle key={`marker-${marker.id}`} cx={x} cy={y} r="3.5"
                            fill={colors[marker.severity]} stroke="white" strokeWidth="1" />
                        );
                      })}
                    </svg>
                  </div>

                  {/* Selected Zone Info */}
                  {selectedZone && (
                    <div className="mt-3 p-2 bg-blue-50 border border-blue-200 rounded text-sm font-medium text-blue-900">
                      Selecionado: {getZoneLabel(selectedZone)}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Damage Form - Right Column */}
            <div className="lg:col-span-1">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Novo Dano</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Type */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Tipo</label>
                    <select
                      value={damageForm.type}
                      onChange={e => setDamageForm(prev => ({ ...prev, type: e.target.value as any }))}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {DAMAGE_TYPES.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Severity */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Gravidade</label>
                    <div className="flex gap-2">
                      {DAMAGE_SEVERITIES.map(s => (
                        <button
                          key={s.value}
                          onClick={() => setDamageForm(prev => ({ ...prev, severity: s.value as any }))}
                          className={`flex-1 px-2 py-1.5 rounded text-xs font-medium border transition-all ${
                            damageForm.severity === s.value
                              ? `${s.color} border-current`
                              : `${s.color} opacity-50 border-transparent`
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Notas</label>
                    <textarea
                      value={damageForm.notes}
                      onChange={e => setDamageForm(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Descrição..."
                      maxLength={100}
                      rows={3}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                    <p className="text-xs text-slate-500 mt-1">{damageForm.notes.length}/100</p>
                  </div>

                  {/* Add Button */}
                  <Button
                    onClick={addMarker}
                    disabled={!selectedZone}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Mileage & Fuel */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Quilometragem & Combustível</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mileage" className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Quilometragem *</label>
                  <input
                    id="mileage"
                    type="number"
                    value={mileage}
                    onChange={e => setMileage(e.target.value)}
                    placeholder="0"
                    className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    min="0"
                  />
                  {mileage && parseInt(mileage) < 0 && (
                    <p className="text-xs text-red-600 mt-1">Deve ser ≥ 0</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Combustível *</label>
                  <FuelGaugeSelector level={fuelLevel} onChange={setFuelLevel} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Damage Summary */}
          {markers.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    Danos Marcados ({markers.length})
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {markers.map(marker => {
                    const typeLabel = DAMAGE_TYPES.find(t => t.value === marker.type)?.label;
                    const severityLabel = DAMAGE_SEVERITIES.find(s => s.value === marker.severity)?.label;
                    const severityColor = {
                      minor: 'bg-yellow-50 border-yellow-200 text-yellow-800',
                      moderate: 'bg-orange-50 border-orange-200 text-orange-800',
                      severe: 'bg-red-50 border-red-200 text-red-800',
                    };

                    return (
                      <div key={marker.id} className={`flex items-start justify-between p-2 rounded border text-sm ${severityColor[marker.severity]}`}>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{getZoneLabel(marker.zone)}</p>
                          <p className="text-xs opacity-80">{typeLabel} • {severityLabel}</p>
                          {marker.notes && <p className="text-xs mt-1 line-clamp-1">{marker.notes}</p>}
                        </div>
                        <button
                          onClick={() => removeMarker(marker.id)}
                          className="ml-2 p-1 hover:bg-black/10 rounded flex-shrink-0"
                          aria-label="Remove damage"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Footer - Fixed */}
      <div className="flex-shrink-0 border-t bg-slate-50 px-6 py-4 flex gap-3 justify-end">
        <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          {isSubmitting ? 'Guardando...' : 'Confirmar Recepção'}
        </Button>
      </div>
    </div>
  );
}
