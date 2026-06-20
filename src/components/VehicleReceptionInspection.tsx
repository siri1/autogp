'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Trash2, Plus, CheckCircle2, X } from 'lucide-react';
import type { Appointment } from './AppointmentBooking';
import { FUEL_LEVELS } from '@/lib/vehicle-inspection';

// Premium Fuel Gauge Component with Dark Background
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
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={dec}
        disabled={safeIdx === 0}
        aria-label="Decrease fuel level"
        className="h-9 w-9 rounded-full bg-slate-700 text-white hover:bg-slate-600 disabled:opacity-30 flex items-center justify-center font-semibold text-sm flex-shrink-0 transition-colors"
      >
        −
      </button>

      <div className="flex-1 min-w-0 h-20">
        <svg viewBox="0 0 120 72" className="w-full h-full drop-shadow-sm">
          <defs>
            <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" style={{ stopColor: '#1e293b', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: '#0f172a', stopOpacity: 1 }} />
            </linearGradient>
          </defs>

          <rect x="1" y="1" width="118" height="70" rx="10" fill="url(#gaugeGrad)" stroke="#334155" strokeWidth="2" />
          <rect x="3" y="3" width="114" height="66" rx="9" fill="none" stroke="#475569" strokeWidth="0.5" opacity="0.5" />

          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${(cx + r * Math.cos((135 * Math.PI) / 180)).toFixed(1)} ${(cy - r * Math.sin((135 * Math.PI) / 180)).toFixed(1)}`}
            fill="none" stroke="#dc2626" strokeWidth="5" strokeLinecap="round" opacity="0.9"
          />

          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx + r} ${cy}`}
            fill="none" stroke="#475569" strokeWidth="3" strokeLinecap="round"
          />

          {[0, 1, 2, 3, 4].map(i => {
            const a = (180 - (i / 4) * 180) * Math.PI / 180;
            const x1 = (cx + tickInner * Math.cos(a)).toFixed(1);
            const y1 = (cy - tickInner * Math.sin(a)).toFixed(1);
            const x2 = (cx + tickOuter * Math.cos(a)).toFixed(1);
            const y2 = (cy - tickOuter * Math.sin(a)).toFixed(1);
            return (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={i === 0 ? '#ef4444' : '#64748b'}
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
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#334155" strokeWidth="1" strokeLinecap="round" />;
          })}

          <line x1={cx} y1={cy} x2={(nx + 1).toFixed(1)} y2={(ny + 1).toFixed(1)}
            stroke="#000000" strokeWidth="3" strokeLinecap="round" opacity="0.3" />
          <line x1={cx} y1={cy} x2={nx.toFixed(1)} y2={ny.toFixed(1)}
            stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx={nx.toFixed(1)} cy={ny.toFixed(1)} r="2.5" fill="#f8fafc" />

          <circle cx={cx} cy={cy} r="5.5" fill="#1e293b" stroke="#334155" strokeWidth="1" />
          <circle cx={cx} cy={cy} r="3" fill="#475569" />

          <text x="10" y={cy + 12} fontSize="12" fontWeight="800" fill="#ef4444" fontFamily="monospace" letterSpacing="1">E</text>
          <text x="110" y={cy + 12} fontSize="12" fontWeight="800" fill="#e2e8f0" fontFamily="monospace" letterSpacing="1" textAnchor="end">F</text>
          <text x={cx} y={cy + 15} textAnchor="middle" fontSize="8" fill="#94a3b8" fontFamily="monospace" fontWeight="600" letterSpacing="0.5">
            {level}
          </text>
        </svg>
      </div>

      <button
        type="button"
        onClick={inc}
        disabled={safeIdx === 4}
        aria-label="Increase fuel level"
        className="h-9 w-9 rounded-full bg-slate-700 text-white hover:bg-slate-600 disabled:opacity-30 flex items-center justify-center font-semibold text-sm flex-shrink-0 transition-colors"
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

// Professional vehicle zones - Clean top-down sedan view
const CAR_ZONES = [
  // Front bumper & hood
  { id: 'hood', path: 'M 70,15 Q 100,10 130,15 L 135,55 Q 100,50 65,55 Z', label: 'Capô' },

  // Front windscreen
  { id: 'windscreen', path: 'M 65,55 Q 100,50 135,55 L 130,75 Q 100,80 70,75 Z', label: 'Pára-brisas' },

  // Front left fender
  { id: 'fl-fender', path: 'M 45,50 Q 65,45 65,75 L 45,85 Z', label: 'Ala Esq' },

  // Front right fender
  { id: 'fr-fender', path: 'M 155,50 Q 135,45 135,75 L 155,85 Z', label: 'Ala Dir' },

  // Roof section
  { id: 'roof', path: 'M 70,75 Q 100,80 130,75 L 130,150 Q 100,155 70,150 Z', label: 'Tejadilho' },

  // Left side (doors)
  { id: 'l-doors', path: 'M 45,80 Q 65,75 65,150 Q 50,155 45,145 Z', label: 'Lado Esq' },

  // Right side (doors)
  { id: 'r-doors', path: 'M 155,80 Q 135,75 135,150 Q 150,155 155,145 Z', label: 'Lado Dir' },

  // Rear windscreen
  { id: 'rear-window', path: 'M 70,150 Q 100,155 130,150 L 130,170 Q 100,175 70,170 Z', label: 'Janela Traseira' },

  // Trunk/Rear
  { id: 'trunk', path: 'M 65,170 Q 100,175 135,170 L 130,210 Q 100,220 70,210 Z', label: 'Mala' },

  // Rear bumper
  { id: 'rear-bumper', path: 'M 70,210 Q 100,220 130,210 L 135,235 Q 100,240 65,235 Z', label: 'Pára-choques' },
];

const TIRE_ZONES = [
  { id: 'tyre-fl', cx: 40, cy: 85, rx: 8, ry: 22, label: 'Pneu Diant Esq' },
  { id: 'tyre-fr', cx: 160, cy: 85, rx: 8, ry: 22, label: 'Pneu Diant Dir' },
  { id: 'tyre-rl', cx: 40, cy: 165, rx: 8, ry: 22, label: 'Pneu Traseiro Esq' },
  { id: 'tyre-rr', cx: 160, cy: 165, rx: 8, ry: 22, label: 'Pneu Traseiro Dir' },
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
  { value: 'minor', label: 'Menor', color: 'bg-amber-50 text-amber-900 border-amber-300' },
  { value: 'moderate', label: 'Moderado', color: 'bg-orange-50 text-orange-900 border-orange-300' },
  { value: 'severe', label: 'Grave', color: 'bg-red-50 text-red-900 border-red-300' },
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
    if (selectedZone === zoneId) return '#60a5fa';
    const severity = worstSeverity(zoneId);
    if (severity === 'severe') return '#f87171';
    if (severity === 'moderate') return '#fb923c';
    if (severity === 'minor') return '#fbbf24';
    return '#e5e7eb';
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
    <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Premium Header */}
      <div className="flex-shrink-0 border-b bg-white shadow-sm px-6 py-5">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Ficha de Recepção</h1>
            <p className="text-sm text-slate-600 mt-1 font-medium">
              {appointment.appointmentNumber}
            </p>
            <p className="text-sm text-slate-700 mt-1">
              {appointment.vehicleMake} {appointment.vehicleModel} <span className="font-mono text-slate-500">({appointment.vehiclePlate})</span>
            </p>
          </div>
          <button
            onClick={onCancel}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Close modal"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 space-y-5">
          {/* Info Banner */}
          <div className="flex gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-blue-800 font-medium">
              Marque todos os danos pré-existentes. Isto protege o cliente e a oficina.
            </p>
          </div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Vehicle Diagram - Left */}
            <div>
              <Card className="h-full">
                <CardHeader className="pb-3 border-b bg-slate-50">
                  <CardTitle className="text-sm font-bold text-slate-900 uppercase tracking-wider">Diagrama de Danos</CardTitle>
                  <p className="text-xs text-slate-600 mt-1">Clique para marcar danos</p>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="border-2 border-slate-200 rounded-lg bg-white p-3">
                    <svg viewBox="10 0 180 250" className="w-full cursor-pointer bg-slate-50 rounded" preserveAspectRatio="xMidYMid meet">
                      {/* Car body outline - clean sedan shape */}
                      <g>
                        {/* Main body outline */}
                        <path
                          d="M 70,15 Q 100,10 130,15 L 135,55 Q 100,50 65,55 L 65,170 Q 100,175 135,170 L 130,210 Q 100,220 70,210 L 65,170 Q 100,155 135,150 L 130,75 Q 100,80 70,75 L 65,55 Q 100,50 65,55 Z"
                          fill="none"
                          stroke="#cbd5e1"
                          strokeWidth="0.5"
                          pointerEvents="none"
                        />
                      </g>

                      {/* Car zones - clickable sections */}
                      {CAR_ZONES.map(zone => (
                        <path
                          key={zone.id}
                          d={zone.path}
                          fill={getFill(zone.id)}
                          stroke={selectedZone === zone.id ? '#1d4ed8' : 'transparent'}
                          strokeWidth={selectedZone === zone.id ? '1.5' : '0'}
                          onClick={() => setSelectedZone(zone.id)}
                          className="hover:opacity-85 transition-opacity"
                          style={{ cursor: 'pointer' }}
                          opacity={selectedZone === zone.id ? '1' : '0.7'}
                        />
                      ))}

                      {/* Tires - professional styling */}
                      {TIRE_ZONES.map(zone => (
                        <g key={zone.id} onClick={() => setSelectedZone(zone.id)} style={{ cursor: 'pointer' }}>
                          {/* Tire outer */}
                          <ellipse
                            cx={zone.cx}
                            cy={zone.cy}
                            rx={zone.rx}
                            ry={zone.ry}
                            fill={getFill(zone.id)}
                            stroke={selectedZone === zone.id ? '#1d4ed8' : '#9ca3af'}
                            strokeWidth={selectedZone === zone.id ? '1.5' : '1'}
                            className="hover:opacity-85 transition-opacity"
                          />
                          {/* Tire rim */}
                          <circle
                            cx={zone.cx}
                            cy={zone.cy}
                            r="3.5"
                            fill="#94a3b8"
                            stroke="#e2e8f0"
                            strokeWidth="0.5"
                            pointerEvents="none"
                          />
                        </g>
                      ))}

                      {/* Damage markers */}
                      {markers.map(marker => {
                        const tireZone = TIRE_ZONES.find(z => z.id === marker.zone);
                        let x = 100, y = 120;

                        if (tireZone) {
                          x = tireZone.cx;
                          y = tireZone.cy;
                        } else {
                          const positions: { [key: string]: [number, number] } = {
                            'hood': [100, 35],
                            'windscreen': [100, 65],
                            'roof': [100, 115],
                            'rear-window': [100, 160],
                            'trunk': [100, 190],
                            'fl-fender': [50, 60],
                            'fr-fender': [150, 60],
                            'l-doors': [50, 115],
                            'r-doors': [150, 115],
                            'rear-bumper': [100, 222],
                          };
                          [x, y] = positions[marker.zone] || [100, 120];
                        }

                        const colors = {
                          minor: '#fbbf24',
                          moderate: '#fb923c',
                          severe: '#f87171',
                        };

                        return (
                          <circle
                            key={`marker-${marker.id}`}
                            cx={x}
                            cy={y}
                            r="3.5"
                            fill={colors[marker.severity]}
                            stroke="white"
                            strokeWidth="1.5"
                            pointerEvents="none"
                          />
                        );
                      })}
                    </svg>
                  </div>

                  {selectedZone && (
                    <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm font-semibold text-blue-900">
                        ✓ {getZoneLabel(selectedZone)}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Form & Summary */}
            <div className="flex flex-col gap-5">
              {/* Damage Entry Form */}
              <Card>
                <CardHeader className="pb-3 border-b bg-slate-50">
                  <CardTitle className="text-sm font-bold text-slate-900 uppercase tracking-wider">Adicionar Dano</CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Tipo de Dano</label>
                    <select
                      value={damageForm.type}
                      onChange={e => setDamageForm(prev => ({ ...prev, type: e.target.value as any }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      {DAMAGE_TYPES.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Gravidade</label>
                    <div className="flex gap-2">
                      {DAMAGE_SEVERITIES.map(s => (
                        <button
                          key={s.value}
                          onClick={() => setDamageForm(prev => ({ ...prev, severity: s.value as any }))}
                          className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border-2 transition-all ${
                            damageForm.severity === s.value
                              ? `${s.color}`
                              : `bg-white border-slate-200 text-slate-600 opacity-60`
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Notas (Opcional)</label>
                    <textarea
                      value={damageForm.notes}
                      onChange={e => setDamageForm(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Descrição detalhada..."
                      maxLength={120}
                      rows={2}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                    <p className="text-xs text-slate-500 mt-1 text-right">{damageForm.notes.length}/120</p>
                  </div>

                  <Button
                    onClick={addMarker}
                    disabled={!selectedZone}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar Dano
                  </Button>
                </CardContent>
              </Card>

              {/* Mileage & Fuel */}
              <Card>
                <CardHeader className="pb-3 border-b bg-slate-50">
                  <CardTitle className="text-sm font-bold text-slate-900 uppercase tracking-wider">Quilometragem & Combustível</CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div>
                    <label htmlFor="mileage" className="block text-xs font-semibold text-slate-700 mb-2 uppercase tracking-wide">Quilometragem *</label>
                    <input
                      id="mileage"
                      type="number"
                      value={mileage}
                      onChange={e => setMileage(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Damage Summary */}
          {markers.length > 0 && (
            <Card>
              <CardHeader className="pb-3 border-b bg-slate-50">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <CardTitle className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                    {markers.length} Dano{markers.length !== 1 ? 's' : ''} Marcado{markers.length !== 1 ? 's' : ''}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {markers.map(marker => {
                    const typeLabel = DAMAGE_TYPES.find(t => t.value === marker.type)?.label;
                    const severityLabel = DAMAGE_SEVERITIES.find(s => s.value === marker.severity)?.label;
                    const colors = {
                      minor: 'bg-amber-50 border-amber-200 text-amber-900',
                      moderate: 'bg-orange-50 border-orange-200 text-orange-900',
                      severe: 'bg-red-50 border-red-200 text-red-900',
                    };

                    return (
                      <div key={marker.id} className={`flex items-start justify-between p-3 rounded-lg border-2 text-sm ${colors[marker.severity]}`}>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold">{getZoneLabel(marker.zone)}</p>
                          <p className="text-xs opacity-80 mt-0.5">{typeLabel} • {severityLabel}</p>
                          {marker.notes && <p className="text-xs mt-1 opacity-75 line-clamp-1">{marker.notes}</p>}
                        </div>
                        <button
                          onClick={() => removeMarker(marker.id)}
                          className="ml-2 p-1.5 hover:bg-white/50 rounded-md flex-shrink-0 transition-colors"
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

      {/* Premium Footer */}
      <div className="flex-shrink-0 border-t bg-white shadow-lg px-6 py-4 flex gap-3 justify-end">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
          className="font-semibold px-6"
        >
          Cancelar
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          className="bg-green-600 hover:bg-green-700 text-white font-semibold px-8"
        >
          {isSubmitting ? '⏳ Guardando...' : '✓ Confirmar Recepção'}
        </Button>
      </div>
    </div>
  );
}
