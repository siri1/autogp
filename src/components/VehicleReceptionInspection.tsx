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
  { id: 'front-bumper', points: '60,8 140,8 152,20 48,20', label: 'Capô' },
  { id: 'fl-fender', points: '20,25 48,20 47,105 20,102', label: 'Ala Esquerda' },
  { id: 'hood', points: '48,20 152,20 152,105 48,105', label: 'Capô' },
  { id: 'fr-fender', points: '180,25 152,20 153,105 180,102', label: 'Ala Direita' },
  { id: 'windscreen', points: '48,105 152,105 148,125 52,125', label: 'Pára-brisas' },
  { id: 'fl-door', points: '15,105 48,105 48,192 15,190', label: 'Porta Esquerda' },
  { id: 'roof', points: '52,125 148,125 148,193 52,193', label: 'Tejadilho' },
  { id: 'fr-door', points: '185,105 152,105 152,192 185,190', label: 'Porta Direita' },
  { id: 'rear-window', points: '52,193 148,193 150,213 50,213', label: 'Janela Traseira' },
  { id: 'rl-quarter', points: '15,190 48,192 48,301 15,299', label: 'Quarto Esquerdo' },
  { id: 'trunk', points: '48,213 152,213 153,301 47,301', label: 'Mala' },
  { id: 'rr-quarter', points: '185,190 152,192 152,301 185,299', label: 'Quarto Direito' },
  { id: 'rear-bumper', points: '48,301 152,301 148,318 52,318', label: 'Pára-choques' },
];

const TIRE_ZONES = [
  { id: 'tyre-fl', cx: 8, cy: 90, label: 'Pneu Dianteiro Esq' },
  { id: 'tyre-fr', cx: 192, cy: 90, label: 'Pneu Dianteiro Dir' },
  { id: 'tyre-rl', cx: 8, cy: 260, label: 'Pneu Traseiro Esq' },
  { id: 'tyre-rr', cx: 192, cy: 260, label: 'Pneu Traseiro Dir' },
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
    <div className="w-full h-screen flex flex-col bg-slate-50 overflow-hidden">
      {/* Enhanced Header */}
      <div className="bg-white border-b shadow-sm px-8 py-4 shrink-0">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Ficha de Recepção</h1>
        <div className="grid grid-cols-6 gap-6 text-sm">
          <div><p className="text-slate-600 font-semibold text-xs uppercase">Marcação</p><p className="text-slate-900 font-mono">{appointment.appointmentNumber}</p></div>
          <div><p className="text-slate-600 font-semibold text-xs uppercase">Viatura</p><p className="text-slate-900">{appointment.vehicleMake} {appointment.vehicleModel}</p></div>
          <div><p className="text-slate-600 font-semibold text-xs uppercase">Matrícula</p><p className="text-slate-900 font-mono font-bold">{appointment.vehiclePlate}</p></div>
          <div><p className="text-slate-600 font-semibold text-xs uppercase">Cliente</p><p className="text-slate-900">{appointment.customerName}</p></div>
          <div><p className="text-slate-600 font-semibold text-xs uppercase">Telefone</p><p className="text-slate-900">{appointment.customerPhone}</p></div>
          <div><p className="text-slate-600 font-semibold text-xs uppercase">Danos</p><p className="text-slate-900 font-bold text-lg text-blue-600">{markers.length}</p></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex gap-6 p-6">
        {/* Left - Vehicle Diagram */}
        <div className="flex-1 flex flex-col min-w-0">
          <Card className="flex-1 flex flex-col overflow-hidden">
            <CardHeader className="pb-3 border-b bg-gradient-to-r from-slate-50 to-slate-100 shrink-0">
              <CardTitle className="text-lg uppercase tracking-wide">Diagrama de Danos da Viatura</CardTitle>
              <p className="text-xs text-slate-600 mt-1">Clique nas áreas para marcar danos pré-existentes</p>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col items-center justify-start p-6 overflow-y-auto">
              <svg viewBox="0 0 200 330" className="w-full max-h-96 border-2 border-slate-300 rounded-lg bg-white cursor-crosshair">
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
                      rx="7"
                      ry="18"
                      fill="#1f2937"
                      stroke={selectedZone === zone.id ? '#2563eb' : '#374151'}
                      strokeWidth={selectedZone === zone.id ? '2' : '1'}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedZone(zone.id)}
                      className="hover:opacity-90 transition-opacity"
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

              {selectedZone && (
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-center w-full">
                  <p className="text-sm font-semibold text-blue-900">
                    Selecionado: {getZoneLabel(selectedZone)}
                  </p>
                </div>
              )}

              {markers.length > 0 && (
                <div className="mt-4 w-full">
                  <p className="text-xs text-slate-600 font-semibold uppercase mb-2">Danos Marcados ({markers.length})</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {markers.map(marker => (
                      <div key={marker.id} className={`flex items-start justify-between p-2 rounded text-xs ${getSeverityColor(marker.severity)}`}>
                        <div className="flex-1">
                          <p className="font-medium">{getZoneLabel(marker.zone)}</p>
                          <p className="opacity-75">{DAMAGE_TYPES.find(t => t.value === marker.type)?.label}</p>
                        </div>
                        <button onClick={() => removeMarker(marker.id)} className="p-1 hover:bg-black/10 rounded">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar - Form Controls */}
        <div className="w-96 flex flex-col gap-4 overflow-y-auto">
          {/* Damage Form Card */}
          <Card className="flex-shrink-0">
            <CardHeader className="pb-3 border-b bg-gradient-to-r from-blue-50 to-blue-100">
              <CardTitle className="text-sm uppercase tracking-wide">Registar Dano</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase">Tipo de Dano</label>
                <select
                  value={damageForm.type}
                  onChange={e => setDamageForm(prev => ({ ...prev, type: e.target.value as any }))}
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {DAMAGE_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase">Gravidade</label>
                <div className="flex gap-1.5">
                  {DAMAGE_SEVERITIES.map(s => (
                    <button
                      key={s.value}
                      onClick={() => setDamageForm(prev => ({ ...prev, severity: s.value as any }))}
                      className={`flex-1 px-2 py-1 rounded text-xs font-bold transition-colors ${
                        damageForm.severity === s.value
                          ? `${s.color} border-2 border-current text-white`
                          : `${s.color} border border-transparent opacity-40 text-white`
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2 uppercase">Notas (Opcional)</label>
                <textarea
                  value={damageForm.notes}
                  onChange={e => setDamageForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Descrever..."
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs h-16"
                />
              </div>

              <Button
                onClick={addMarker}
                disabled={!selectedZone}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs h-8"
              >
                <Plus className="h-3 w-3 mr-1" />
                Adicionar Dano
              </Button>
            </CardContent>
          </Card>

          {/* Severity Legend */}
          <Card className="flex-shrink-0">
            <CardHeader className="pb-2 border-b bg-gradient-to-r from-slate-50 to-slate-100">
              <CardTitle className="text-xs uppercase tracking-wide">Legenda de Gravidade</CardTitle>
            </CardHeader>
            <CardContent className="pt-3 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                <span className="text-xs text-slate-700">Leve — Pequenos danos cosméticos</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-orange-400"></div>
                <span className="text-xs text-slate-700">Moderado — Danos visíveis</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <span className="text-xs text-slate-700">Grave — Danos estruturais</span>
              </div>
            </CardContent>
          </Card>

          {/* Mileage & Fuel Card */}
          <Card className="flex-shrink-0">
            <CardHeader className="pb-3 border-b bg-gradient-to-r from-emerald-50 to-emerald-100">
              <CardTitle className="text-xs uppercase tracking-wide">Quilometragem e Combustível</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Quilometragem na Entrada *</label>
                <input
                  type="number"
                  value={mileage}
                  onChange={e => setMileage(e.target.value)}
                  placeholder="0"
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                />
                {mileage && parseInt(mileage) < 0 && (
                  <p className="text-xs text-red-600 mt-1">A quilometragem deve ser ≥ 0</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Nível de Combustível *</label>
                <FuelGaugeSelector level={fuelLevel} onChange={setFuelLevel} />
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-2 flex-shrink-0">
            <Button variant="outline" onClick={onCancel} disabled={isSubmitting} className="flex-1 h-9 text-xs">
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!canSubmit || isSubmitting}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white h-9 text-xs"
            >
              <Download className="h-3 w-3 mr-1" />
              {isSubmitting ? 'Guardando...' : 'Confirmar'}
            </Button>
          </div>
        </div>
      </div>

      {/* Footer Info Banner */}
      <div className="bg-amber-50 border-t border-amber-200 px-8 py-3 shrink-0 flex gap-3">
        <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-amber-700">
          Documente todos os danos pré-existentes. Isto protege tanto o cliente como a oficina de responsabilidades futuras.
        </p>
      </div>
    </div>
  );
}
