'use client';

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Plus, Trash2, Download } from 'lucide-react';
import type { Appointment } from './AppointmentBooking';
import { FUEL_LEVELS } from '@/lib/vehicle-inspection';

// Fuel Gauge Component
function FuelGaugeSelector({ level, onChange }: { level: string; onChange: (l: string) => void }) {
  const idx = FUEL_LEVELS.indexOf(level as typeof FUEL_LEVELS[number]);
  const safeIdx = idx < 0 ? 2 : idx;

  const cx = 60, cy = 60, r = 46;
  const angleDeg = 180 - (safeIdx / 4) * 180;
  const angleRad = (angleDeg * Math.PI) / 180;
  const nx = cx + r * Math.cos(angleRad);
  const ny = cy - r * Math.sin(angleRad);

  const tickOuter = r + 1;
  const tickInner = r - 9;

  const dec = () => onChange(FUEL_LEVELS[Math.max(0, safeIdx - 1)]);
  const inc = () => onChange(FUEL_LEVELS[Math.min(4, safeIdx + 1)]);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={dec}
        disabled={safeIdx === 0}
        className="h-8 w-8 rounded-full bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-20 flex items-center justify-center font-bold text-lg select-none flex-shrink-0"
      >
        ‹
      </button>

      <div className="flex-1 min-w-0">
        <svg viewBox="0 0 120 72" className="w-full drop-shadow-md">
          <rect x="1" y="1" width="118" height="70" rx="10" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
          <rect x="3" y="3" width="114" height="66" rx="9" fill="none" stroke="#334155" strokeWidth="0.5" />

          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${(cx + r * Math.cos((135 * Math.PI) / 180)).toFixed(1)} ${(cy - r * Math.sin((135 * Math.PI) / 180)).toFixed(1)}`}
            fill="none" stroke="#7f1d1d" strokeWidth="5" strokeLinecap="round" opacity="0.8"
          />

          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx + r} ${cy}`}
            fill="none" stroke="#334155" strokeWidth="3" strokeLinecap="round"
          />

          {[0, 1, 2, 3, 4].map(i => {
            const a = (180 - (i / 4) * 180) * Math.PI / 180;
            const x1 = (cx + tickInner * Math.cos(a)).toFixed(1);
            const y1 = (cy - tickInner * Math.sin(a)).toFixed(1);
            const x2 = (cx + tickOuter * Math.cos(a)).toFixed(1);
            const y2 = (cy - tickOuter * Math.sin(a)).toFixed(1);
            return (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={i === 0 ? '#ef4444' : '#94a3b8'}
                strokeWidth={i === 0 || i === 4 ? '2' : '1.5'}
                strokeLinecap="round"
              />
            );
          })}

          {[1, 2, 3].map(i => {
            const a = (180 - ((i - 0.5) / 4) * 180) * Math.PI / 180;
            const subInner = r - 5;
            const x1 = (cx + subInner * Math.cos(a)).toFixed(1);
            const y1 = (cy - subInner * Math.sin(a)).toFixed(1);
            const x2 = (cx + tickOuter * Math.cos(a)).toFixed(1);
            const y2 = (cy - tickOuter * Math.sin(a)).toFixed(1);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#475569" strokeWidth="1" strokeLinecap="round" />;
          })}

          <line x1={cx} y1={cy} x2={(nx + 0.8).toFixed(1)} y2={(ny + 0.8).toFixed(1)}
            stroke="#000000" strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
          <line x1={cx} y1={cy} x2={nx.toFixed(1)} y2={ny.toFixed(1)}
            stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
          <circle cx={nx.toFixed(1)} cy={ny.toFixed(1)} r="2" fill="#f8fafc" />

          <circle cx={cx} cy={cy} r="5" fill="#334155" />
          <circle cx={cx} cy={cy} r="3.5" fill="#64748b" />
          <circle cx={cx} cy={cy} r="1.5" fill="#94a3b8" />

          <text x="8" y={cy + 11} fontSize="11" fontWeight="800" fill="#ef4444" fontFamily="monospace">E</text>
          <text x="106" y={cy + 11} fontSize="11" fontWeight="800" fill="#f8fafc" fontFamily="monospace" textAnchor="end">F</text>
          <text x={cx} y={cy + 13} textAnchor="middle" fontSize="7.5" fill="#64748b" fontFamily="monospace" letterSpacing="0.5">
            {level}
          </text>
        </svg>
      </div>

      <button
        type="button"
        onClick={inc}
        disabled={safeIdx === 4}
        className="h-8 w-8 rounded-full bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-20 flex items-center justify-center font-bold text-lg select-none flex-shrink-0"
      >
        ›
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
  { id: 'fl-fender', points: '10,30 50,22 48,150 10,145', label: 'Ala Dianteira Esquerda' },
  { id: 'hood', points: '50,22 170,22 170,150 50,150', label: 'Capô' },
  { id: 'fr-fender', points: '210,30 170,22 172,150 210,145', label: 'Ala Dianteira Direita' },
  { id: 'windscreen', points: '50,150 170,150 165,188 55,188', label: 'Pára-brisas' },
  { id: 'fl-door', points: '8,150 50,150 50,330 8,325', label: 'Porta Dianteira Esquerda' },
  { id: 'roof', points: '55,188 165,188 165,312 55,312', label: 'Tejadilho' },
  { id: 'fr-door', points: '212,150 170,150 170,330 212,325', label: 'Porta Dianteira Direita' },
  { id: 'rear-window', points: '55,312 165,312 170,350 50,350', label: 'Janela Traseira' },
  { id: 'rl-quarter', points: '8,325 50,330 50,435 8,430', label: 'Quarto Traseiro Esquerdo' },
  { id: 'trunk', points: '50,350 170,350 172,435 48,435', label: 'Mala' },
  { id: 'rr-quarter', points: '212,325 170,330 170,435 212,430', label: 'Quarto Traseiro Direito' },
  { id: 'rear-bumper', points: '50,435 170,435 157,455 63,455', label: 'Pára-choques Traseiro' },
];

const TIRE_ZONES = [
  { id: 'tyre-fl', cx: -7, cy: 82, label: 'Pneu Dianteiro Esquerdo' },
  { id: 'tyre-fr', cx: 227, cy: 82, label: 'Pneu Dianteiro Direito' },
  { id: 'tyre-rl', cx: -7, cy: 375, label: 'Pneu Traseiro Esquerdo' },
  { id: 'tyre-rr', cx: 227, cy: 375, label: 'Pneu Traseiro Direito' },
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
  { value: 'minor', label: 'Menor', color: 'bg-yellow-100' },
  { value: 'moderate', label: 'Moderado', color: 'bg-orange-100' },
  { value: 'severe', label: 'Grave', color: 'bg-red-100' },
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
  const [step, setStep] = useState<'damage' | 'confirmation'>('damage');
  const [markers, setMarkers] = useState<DamageMarker[]>([]);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [damageForm, setDamageForm] = useState({
    type: 'scratch' as const,
    severity: 'minor' as const,
    notes: '',
  });

  const [mileage, setMileage] = useState('');
  const [fuelLevel, setFuelLevel] = useState('1/2');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const getSeverityColor = (severity: DamageMarker['severity']) => {
    switch (severity) {
      case 'minor': return 'bg-yellow-100 text-yellow-800';
      case 'moderate': return 'bg-orange-100 text-orange-800';
      case 'severe': return 'bg-red-100 text-red-800';
    }
  };

  const canSubmit = mileage.trim() !== '' && parseInt(mileage) >= 0 && fuelLevel;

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
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Ficha de Recepção de Viatura</h2>
        <p className="text-sm text-slate-600 mt-1">
          {appointment.appointmentNumber} — {appointment.vehicleMake} {appointment.vehicleModel} ({appointment.vehiclePlate})
        </p>
      </div>

      {/* SECTION 1 — Diagrama de Danos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg uppercase tracking-wide">Diagrama de Danos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-6">
            {/* Vehicle Diagram */}
            <div className="col-span-2">
              <div className="border rounded-lg p-4 bg-slate-50">
                <p className="text-xs text-slate-600 mb-3">Clique nas áreas da viatura para marcar danos</p>
                <svg viewBox="-18 0 256 475" className="w-full border border-slate-300 rounded bg-white cursor-crosshair">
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

              {selectedZone && (
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm font-semibold text-blue-900">
                    Selecionado: {getZoneLabel(selectedZone)}
                  </p>
                </div>
              )}
            </div>

            {/* Damage Form */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Tipo de Dano</label>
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
                <label className="block text-sm font-medium text-slate-700 mb-2">Gravidade</label>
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
                <label className="block text-sm font-medium text-slate-700 mb-2">Notas (Opcional)</label>
                <textarea
                  value={damageForm.notes}
                  onChange={e => setDamageForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Descrever..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm h-20"
                />
              </div>

              <Button
                onClick={addMarker}
                disabled={!selectedZone}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Dano
              </Button>
            </div>
          </div>

          {/* Damage List */}
          {markers.length > 0 && (
            <div className="border-t pt-4">
              <h3 className="font-semibold text-slate-900 mb-3 uppercase tracking-wide">Danos Marcados ({markers.length})</h3>
              <div className="space-y-2">
                {markers.map(marker => (
                  <div key={marker.id} className={`flex items-start justify-between p-3 rounded-lg ${getSeverityColor(marker.severity)}`}>
                    <div>
                      <p className="text-sm font-medium">{getZoneLabel(marker.zone)}</p>
                      <p className="text-xs opacity-75">
                        {DAMAGE_TYPES.find(t => t.value === marker.type)?.label} • {DAMAGE_SEVERITIES.find(s => s.value === marker.severity)?.label}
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
        </CardContent>
      </Card>

      {/* SECTION 2 — Quilometragem e Combustível */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg uppercase tracking-wide">Quilometragem e Combustível</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Quilometragem na Entrada *</label>
              <input
                type="number"
                value={mileage}
                onChange={e => setMileage(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {mileage && parseInt(mileage) < 0 && (
                <p className="text-xs text-red-600 mt-1">A quilometragem deve ser ≥ 0</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Nível de Combustível *</label>
              <FuelGaugeSelector level={fuelLevel} onChange={setFuelLevel} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Info Banner */}
      <div className="flex gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-700">
          Documente todos os danos pré-existentes. Isto protege tanto o cliente como a oficina.
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-end border-t pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Download className="h-4 w-4 mr-2" />
          {isSubmitting ? 'Guardando...' : 'Confirmar Recepção'}
        </Button>
      </div>
    </div>
  );
}
