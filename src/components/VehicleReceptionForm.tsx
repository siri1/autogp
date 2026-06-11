'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Download, X, Trash2, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { generateCarReceptionSheetPDF } from '@/lib/car-reception-sheet';
import type { Appointment } from './AppointmentBooking';
import {
  type DamageMarker, type DamageSeverity,
  DAMAGE_TYPES, DAMAGE_SEVERITIES, FUEL_LEVELS, ZONE_LABELS,
  severityFill, severityStroke,
} from '@/lib/vehicle-inspection';
import { generateSafeId } from '@/lib/id-utils';

const TYRE_ZONES: { id: string; cx: number; cy: number; rx: number; ry: number; labelX: number; labelY: number }[] = [
  { id: 'tyre-fl', cx: -7,  cy: 82,  rx: 10, ry: 27, labelX: -7,  labelY: 82  },
  { id: 'tyre-fr', cx: 227, cy: 82,  rx: 10, ry: 27, labelX: 227, labelY: 82  },
  { id: 'tyre-rl', cx: -7,  cy: 375, rx: 10, ry: 27, labelX: -7,  labelY: 375 },
  { id: 'tyre-rr', cx: 227, cy: 375, rx: 10, ry: 27, labelX: 227, labelY: 375 },
];

const CAR_ZONES: { id: string; points: string; labelX: number; labelY: number; rotate?: boolean }[] = [
  { id: 'front-bumper', points: '65,2 155,2 170,22 50,22',          labelX: 110, labelY: 13  },
  { id: 'fl-fender',    points: '10,30 50,22 48,150 10,145',         labelX: 29,  labelY: 86, rotate: true },
  { id: 'hood',         points: '50,22 170,22 170,150 50,150',        labelX: 110, labelY: 86  },
  { id: 'fr-fender',    points: '210,30 170,22 172,150 210,145',      labelX: 191, labelY: 86, rotate: true },
  { id: 'windscreen',   points: '50,150 170,150 165,188 55,188',      labelX: 110, labelY: 170 },
  { id: 'fl-door',      points: '8,150 50,150 50,330 8,325',          labelX: 29,  labelY: 237, rotate: true },
  { id: 'roof',         points: '55,188 165,188 165,312 55,312',      labelX: 110, labelY: 250 },
  { id: 'fr-door',      points: '212,150 170,150 170,330 212,325',    labelX: 191, labelY: 237, rotate: true },
  { id: 'rear-window',  points: '55,312 165,312 170,350 50,350',      labelX: 110, labelY: 331 },
  { id: 'rl-quarter',   points: '8,325 50,330 50,435 8,430',          labelX: 29,  labelY: 380, rotate: true },
  { id: 'trunk',        points: '50,350 170,350 172,435 48,435',      labelX: 110, labelY: 392 },
  { id: 'rr-quarter',   points: '212,325 170,330 170,435 212,430',    labelX: 191, labelY: 380, rotate: true },
  { id: 'rear-bumper',  points: '50,435 170,435 157,455 63,455',      labelX: 110, labelY: 446 },
];

const SEVERITY_BADGE: Record<DamageSeverity, string> = {
  minor:    'bg-yellow-100 text-yellow-700',
  moderate: 'bg-orange-100 text-orange-700',
  severe:   'bg-red-100 text-red-700',
};

// Fuel Gauge Component
function FuelGaugeSelector({
  level,
  onChange,
}: {
  level: string;
  onChange: (l: string) => void;
}) {
  const idx = FUEL_LEVELS.indexOf(level as typeof FUEL_LEVELS[number]);
  const safeIdx = idx < 0 ? 2 : idx; // Default to 1/2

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
        className="h-8 w-8 rounded-full bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-20 flex items-center justify-center font-bold text-lg leading-none select-none flex-shrink-0"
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
        className="h-8 w-8 rounded-full bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-20 flex items-center justify-center font-bold text-lg leading-none select-none flex-shrink-0"
      >
        ›
      </button>
    </div>
  );
}

// Car Diagram Component
function CarDiagram({
  markers,
  selectedZone,
  onZoneClick,
}: {
  markers: DamageMarker[];
  selectedZone: string | null;
  onZoneClick: (zoneId: string) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const zoneMarkers = (zoneId: string) => markers.filter(m => m.zone === zoneId);
  const worstSeverity = (zoneId: string) => {
    const zm = zoneMarkers(zoneId);
    if (zm.length === 0) return null;
    if (zm.some(m => m.severity === 'severe'))   return 'severe';
    if (zm.some(m => m.severity === 'moderate')) return 'moderate';
    return 'minor';
  };

  const getFill = (zoneId: string) => {
    if (selectedZone === zoneId) return '#bfdbfe';
    const ws = worstSeverity(zoneId);
    if (ws) return severityFill(ws);
    if (hovered === zoneId) return '#e2e8f0';
    return '#f1f5f9';
  };

  const getStroke = (zoneId: string) => {
    if (selectedZone === zoneId) return '#3b82f6';
    const ws = worstSeverity(zoneId);
    if (ws) return severityStroke(ws);
    return '#94a3b8';
  };

  return (
    <svg
      viewBox="-18 0 256 475"
      className="w-full max-w-sm mx-auto select-none"
      style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.12))' }}
    >
      <path
        d="M 65,2 L 155,2 L 210,30 L 212,150 L 212,325 L 210,430 L 157,455 L 63,455 L 10,430 L 8,325 L 8,150 L 10,30 Z"
        fill="#e2e8f0"
        stroke="#94a3b8"
        strokeWidth="1.5"
      />

      {CAR_ZONES.map(zone => {
        const count = zoneMarkers(zone.id).length;
        const isNarrow = zone.rotate;
        return (
          <g key={zone.id}>
            <polygon
              points={zone.points}
              fill={getFill(zone.id)}
              stroke={getStroke(zone.id)}
              strokeWidth={selectedZone === zone.id ? 2 : 1}
              style={{ cursor: 'pointer', transition: 'fill 0.15s' }}
              onClick={() => onZoneClick(zone.id)}
              onMouseEnter={() => setHovered(zone.id)}
              onMouseLeave={() => setHovered(null)}
            />
            {count > 0 ? (
              <text x={zone.labelX} y={zone.labelY} textAnchor="middle"
                fontSize={isNarrow ? 9 : 10} fontWeight="700"
                fill={severityStroke(worstSeverity(zone.id)!)}
                style={{ pointerEvents: 'none' }}
                transform={isNarrow ? `rotate(-90,${zone.labelX},${zone.labelY})` : undefined}
              >{count}</text>
            ) : null}
          </g>
        );
      })}

      {TYRE_ZONES.map(t => {
        const count = zoneMarkers(t.id).length;
        const ws    = worstSeverity(t.id);
        const fill  = selectedZone === t.id ? '#bfdbfe' : ws ? severityFill(ws) : hovered === t.id ? '#e2e8f0' : '#1e293b';
        const stroke = selectedZone === t.id ? '#3b82f6' : ws ? severityStroke(ws) : '#0f172a';
        return (
          <g key={t.id}>
            <ellipse cx={t.cx} cy={t.cy} rx={t.rx} ry={t.ry}
              fill={fill} stroke={stroke} strokeWidth={selectedZone === t.id ? 2 : 1.5}
              style={{ cursor: 'pointer', transition: 'fill 0.15s' }}
              onClick={() => onZoneClick(t.id)}
              onMouseEnter={() => setHovered(t.id)}
              onMouseLeave={() => setHovered(null)}
            />
            <ellipse cx={t.cx} cy={t.cy} rx={t.rx * 0.5} ry={t.ry * 0.5}
              fill="none" stroke={ws ? severityStroke(ws) : '#334155'} strokeWidth="0.8"
              style={{ pointerEvents: 'none' }}
            />
            {count > 0 ? (
              <text x={t.labelX} y={t.labelY + 4} textAnchor="middle"
                fontSize={8} fontWeight="700" fill={ws ? severityStroke(ws) : '#fff'}
                style={{ pointerEvents: 'none' }}>{count}</text>
            ) : null}
          </g>
        );
      })}

      <line x1="80" y1="155" x2="75" y2="188" stroke="#cbd5e1" strokeWidth="1" />
      <line x1="140" y1="155" x2="145" y2="188" stroke="#cbd5e1" strokeWidth="1" />
      <line x1="80" y1="312" x2="75" y2="350" stroke="#cbd5e1" strokeWidth="1" />
      <line x1="140" y1="312" x2="145" y2="350" stroke="#cbd5e1" strokeWidth="1" />

      <text x="110" y="472" textAnchor="middle" fontSize="9" fill="#94a3b8">▼ REAR</text>
      <text x="110" y="0" textAnchor="middle" fontSize="9" fill="#94a3b8" dy="9">▲ FRONT</text>
    </svg>
  );
}

// Signature Pad Component
function SignaturePad({
  label,
  onCapture,
}: {
  label?: string;
  onCapture: (data: string | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing   = useRef(false);
  const [hasSig, setHasSig] = useState(false);

  const pos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const r = canvas.getBoundingClientRect();
    const scaleX = canvas.width / r.width;
    const scaleY = canvas.height / r.height;
    if ('touches' in e) {
      return { x: (e.touches[0].clientX - r.left) * scaleX, y: (e.touches[0].clientY - r.top) * scaleY };
    }
    return { x: (e.clientX - r.left) * scaleX, y: (e.clientY - r.top) * scaleY };
  };

  const start = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext('2d')!;
    const p      = pos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    drawing.current = true;
    setHasSig(true);
  };

  const move = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing.current) return;
    e.preventDefault();
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext('2d')!;
    const p      = pos(e, canvas);
    ctx.lineWidth   = 2.5;
    ctx.strokeStyle = '#1e293b';
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const stop = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    drawing.current = false;
  };

  const clear = () => {
    const canvas = canvasRef.current!;
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
    onCapture(null);
  };

  const save = () => {
    onCapture(hasSig ? canvasRef.current!.toDataURL() : null);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  return (
    <div className="space-y-2">
      {label && <label className="text-sm font-medium text-slate-700 block">{label}</label>}
      <canvas
        ref={canvasRef}
        width={600}
        height={100}
        className={`w-full border-2 rounded-lg bg-white cursor-crosshair transition-colors ${
          hasSig ? 'border-blue-400' : 'border-dashed border-slate-300'
        }`}
        style={{ touchAction: 'none' }}
        onMouseDown={start}
        onMouseMove={move}
        onMouseUp={stop}
        onMouseLeave={stop}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={stop}
      />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={clear} className="flex-1 text-xs">Clear</Button>
        <Button size="sm" onClick={save} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs">Save</Button>
      </div>
    </div>
  );
}

interface VehicleReceptionFormProps {
  appointment: Appointment;
  currentUserName: string;
  onClose?: () => void;
  onSave?: (data: VehicleReceptionData) => void;
}

export interface VehicleReceptionData {
  mileageOnArrival: number;
  fuelLevel: string;
  vehicleCondition: string;
  damageMarkers: DamageMarker[];
  receivedByName: string;
  customerSignatureBase64?: string;
}

export default function VehicleReceptionForm({
  appointment,
  currentUserName,
  onClose,
  onSave,
}: VehicleReceptionFormProps) {
  const [mileage, setMileage] = useState(0);
  const [fuelLevel, setFuelLevel] = useState('1/2');
  const [condition, setCondition] = useState('');
  const [receivedByName, setReceivedByName] = useState(currentUserName);
  const [customerSig, setCustomerSig] = useState<string | null>(null);
  const [damageMarkers, setDamageMarkers] = useState<DamageMarker[]>([]);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [showDamageForm, setShowDamageForm] = useState(false);
  const [damageForm, setDamageForm] = useState({ type: 'scratch' as any, severity: 'minor' as DamageSeverity, notes: '' });

  const handleZoneClick = (zoneId: string) => {
    setSelectedZone(zoneId);
    setDamageForm({ type: 'scratch', severity: 'minor', notes: '' });
    setShowDamageForm(true);
  };

  const addDamage = () => {
    if (!selectedZone) return;
    const marker: DamageMarker = {
      id: generateSafeId(),
      zone: selectedZone,
      zoneName: ZONE_LABELS[selectedZone] ?? selectedZone,
      type: damageForm.type,
      severity: damageForm.severity,
      notes: damageForm.notes,
    };
    setDamageMarkers([...damageMarkers, marker]);
    setShowDamageForm(false);
    setSelectedZone(null);
  };

  const removeMarker = (markerId: number) => {
    setDamageMarkers(damageMarkers.filter(m => m.id !== markerId));
  };

  const handleSubmit = () => {
    if (!mileage || !condition.trim() || !receivedByName.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    const pdfData = {
      appointmentNumber: appointment.appointmentNumber,
      receptionDate: new Date().toLocaleDateString('pt-AO'),
      receptionTime: new Date().toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' }),
      customerName: appointment.customerName,
      customerPhone: appointment.customerPhone,
      vehicleMake: appointment.vehicleMake,
      vehicleModel: appointment.vehicleModel,
      vehiclePlate: appointment.vehiclePlate,
      mileageOnArrival: mileage,
      fuelLevel,
      vehicleCondition: condition,
      damageNotes: damageMarkers.length > 0 ? `${damageMarkers.length} damage markers recorded` : undefined,
      receivedByName,
      customerSignatureBase64: customerSig || undefined,
    };

    generateCarReceptionSheetPDF(pdfData);

    if (onSave) {
      onSave({
        mileageOnArrival: mileage,
        fuelLevel,
        vehicleCondition: condition,
        damageMarkers,
        receivedByName,
        customerSignatureBase64: customerSig || undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Vehicle Reception Sheet</CardTitle>
              <CardDescription>
                {appointment.appointmentNumber} — {appointment.vehicleMake} {appointment.vehicleModel} ({appointment.vehiclePlate})
              </CardDescription>
            </div>
            {onClose && <button onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100"><X className="h-5 w-5" /></button>}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Customer & Vehicle Info — Quick Reference */}
          <div className="grid md:grid-cols-2 gap-6 pb-2 border-b">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Customer</p>
              <p className="text-base font-semibold text-slate-900 mt-1">{appointment.customerName}</p>
              <p className="text-sm text-slate-600 mt-1">{appointment.customerPhone}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Vehicle</p>
              <p className="text-base font-semibold text-slate-900 mt-1">{appointment.vehicleMake} {appointment.vehicleModel}</p>
              <p className="text-sm font-mono text-slate-600 mt-1">{appointment.vehiclePlate}</p>
            </div>
          </div>

          {/* Main Layout: Two Columns */}
          <div className="grid lg:grid-cols-3 gap-8">
            {/* LEFT COLUMN: Form Fields (2 parts) */}
            <div className="lg:col-span-1 space-y-6">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide mb-4">Reception Details</h3>

                {/* Mileage */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-700 mb-2">Odometer Reading (km) *</label>
                  <input
                    type="number"
                    min="0"
                    value={mileage}
                    onChange={e => setMileage(parseInt(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    placeholder="0"
                  />
                </div>

                {/* Fuel Level */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-3">Fuel Level *</label>
                  <FuelGaugeSelector level={fuelLevel} onChange={setFuelLevel} />
                </div>
              </div>

              {/* Vehicle Condition */}
              <div>
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide mb-4">Condition Report</h3>
                <label className="block text-sm font-medium text-slate-700 mb-2">Overall Condition *</label>
                <textarea
                  value={condition}
                  onChange={e => setCondition(e.target.value)}
                  placeholder="Paint condition, dents, scratches, interior cleanliness, glass condition..."
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none"
                  rows={5}
                />
              </div>
            </div>

            {/* CENTER & RIGHT: Vehicle Sketch & Damage Assessment (2 parts) */}
            <div className="lg:col-span-2 space-y-6">
              {/* Vehicle Sketch Section */}
              <div className="flex flex-col items-center space-y-4 bg-slate-50 rounded-xl p-6">
                <div>
                  <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide mb-1">Vehicle Damage Diagram</h3>
                  <p className="text-xs text-slate-600">Click zones to mark damage • 🟡 Minor | 🟠 Moderate | 🔴 Severe</p>
                </div>

                {/* Car Diagram — Optimized Size */}
                <div className="w-full max-w-md px-4">
                  <CarDiagram
                    markers={damageMarkers}
                    selectedZone={selectedZone}
                    onZoneClick={handleZoneClick}
                  />
                </div>
              </div>

              {/* Damage Form (shown when zone selected) */}
              {showDamageForm && selectedZone && (
                <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg space-y-3 max-w-sm">
                  <p className="font-semibold text-orange-800 text-sm">
                    Mark Damage: <span className="text-orange-700 font-bold">{ZONE_LABELS[selectedZone]}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">Type</label>
                      <select
                        value={damageForm.type}
                        onChange={e => setDamageForm(p => ({ ...p, type: e.target.value }))}
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        {DAMAGE_TYPES.map(d => <option key={d.value} value={d.value}>{d.icon} {d.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1.5">Severity</label>
                      <select
                        value={damageForm.severity}
                        onChange={e => setDamageForm(p => ({ ...p, severity: e.target.value as DamageSeverity }))}
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        {DAMAGE_SEVERITIES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="Notes..."
                    value={damageForm.notes}
                    onChange={e => setDamageForm(p => ({ ...p, notes: e.target.value }))}
                    className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                  />
                  <div className="flex gap-2 justify-end pt-2">
                    <Button size="sm" variant="outline" onClick={() => { setShowDamageForm(false); setSelectedZone(null); }}>Cancel</Button>
                    <Button size="sm" onClick={addDamage} className="bg-orange-600 hover:bg-orange-700 text-white">Add</Button>
                  </div>
                </div>
              )}

              {/* Damage List */}
              {damageMarkers.length > 0 && (
                <div className="bg-orange-50 rounded-lg border border-orange-200 p-4">
                  <h4 className="font-semibold text-slate-900 text-sm mb-3 uppercase tracking-wide">Damage Records ({damageMarkers.length})</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {damageMarkers.map(m => (
                      <div key={m.id} className="flex items-center gap-2 p-2.5 bg-white border border-orange-100 rounded-lg text-xs">
                        <span className="font-medium text-slate-700 flex-1 min-w-0">{m.zoneName}</span>
                        <Badge className={`text-xs shrink-0 ${SEVERITY_BADGE[m.severity]}`}>{m.type}</Badge>
                        <Badge className={`text-xs shrink-0 ${SEVERITY_BADGE[m.severity]}`}>{m.severity}</Badge>
                        {m.notes && <span className="text-slate-500 text-xs hidden sm:inline truncate max-w-20">{m.notes}</span>}
                        <button onClick={() => removeMarker(m.id)} className="text-slate-300 hover:text-red-500 shrink-0 ml-1"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* BOTTOM SECTION: Receptionist & Signature */}
          <div className="border-t pt-6 space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Receptionist Details */}
              <div>
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide mb-4">Receptionist</h3>
                <label className="block text-sm font-medium text-slate-700 mb-2">Received By *</label>
                <input
                  type="text"
                  value={receivedByName}
                  onChange={e => setReceivedByName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder={currentUserName}
                />
              </div>

              {/* Customer Signature */}
              <div>
                <h3 className="font-semibold text-slate-900 text-sm uppercase tracking-wide mb-4">Signature</h3>
                <p className="text-xs text-slate-600 mb-3">Customer acknowledgment</p>
                <div className="border-2 border-dashed border-slate-300 rounded-lg overflow-hidden">
                  <SignaturePad label="" onCapture={setCustomerSig} />
                </div>
              </div>
            </div>
          </div>

          {/* Signature Confirmation */}
          {customerSig && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
              <div className="h-5 w-5 rounded-full bg-green-500" />
              <p className="text-sm font-medium text-green-800">Customer signature captured</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="border-t pt-8 flex gap-3 justify-end">
            {onClose && (
              <Button variant="outline" onClick={onClose} className="px-6 py-2.5 text-sm font-medium">
                Cancel
              </Button>
            )}
            <Button
              onClick={handleSubmit}
              className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium px-6 py-2.5 text-sm flex items-center gap-2 shadow-sm"
            >
              <Download className="h-4 w-4" />
              Generate PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Info Banner */}
      <div className="flex gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-blue-700">
          All sections must be completed before generating the PDF. Damage markers are saved to the job card for reference.
        </p>
      </div>
    </div>
  );
}
