'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Download, X } from 'lucide-react';
import { generateCarReceptionSheetPDF } from '@/lib/car-reception-sheet';
import type { Appointment } from './AppointmentBooking';
import { FUEL_LEVELS } from '@/lib/vehicle-inspection';

// Fuel Gauge Component
function FuelGaugeSelector({
  level,
  onChange,
}: {
  level: string;
  onChange: (l: string) => void;
}) {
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

interface CarReceptionSheetProps {
  appointment: Appointment;
  currentUserName: string;
  onClose?: () => void;
  onSave?: (data: CarReceptionSheetData) => void;
}

export interface CarReceptionSheetData {
  mileageOnArrival: number;
  fuelLevel: string;
  vehicleCondition: string;
  damageNotes: string;
  receivedByName: string;
  customerSignatureBase64?: string;
}

export default function CarReceptionSheet({
  appointment,
  currentUserName,
  onClose,
  onSave,
}: CarReceptionSheetProps) {
  const signatureCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [formData, setFormData] = useState<CarReceptionSheetData>({
    mileageOnArrival: 0,
    fuelLevel: '1/2',
    vehicleCondition: '',
    damageNotes: '',
    receivedByName: currentUserName,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize canvas
  useEffect(() => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
  }, []);

  // Signature drawing handlers
  const handleSignatureStart = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const handleSignatureMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;

    const canvas = signatureCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleSignatureEnd = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setFormData(prev => ({ ...prev, customerSignatureBase64: undefined }));
  };

  const handleSaveSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;

    const signatureBase64 = canvas.toDataURL('image/png');
    setFormData(prev => ({ ...prev, customerSignatureBase64: signatureBase64 }));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.mileageOnArrival || formData.mileageOnArrival < 0) {
      newErrors.mileageOnArrival = 'Mileage is required and must be >= 0';
    }
    if (!formData.vehicleCondition.trim()) {
      newErrors.vehicleCondition = 'Vehicle condition is required';
    }
    if (!formData.receivedByName.trim()) {
      newErrors.receivedByName = 'Receptionist name is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validateForm()) return;

    // Generate PDF
    const pdfData = {
      appointmentNumber: appointment.appointmentNumber,
      receptionDate: new Date().toLocaleDateString('pt-AO'),
      receptionTime: new Date().toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' }),
      customerName: appointment.customerName,
      customerPhone: appointment.customerPhone,
      vehicleMake: appointment.vehicleMake,
      vehicleModel: appointment.vehicleModel,
      vehiclePlate: appointment.vehiclePlate,
      vehicleYear: undefined,
      mileageOnArrival: formData.mileageOnArrival,
      fuelLevel: formData.fuelLevel,
      vehicleCondition: formData.vehicleCondition,
      damageNotes: formData.damageNotes || undefined,
      receivedByName: formData.receivedByName,
      customerSignatureBase64: formData.customerSignatureBase64,
    };

    // Generate and open PDF
    generateCarReceptionSheetPDF(pdfData);

    // Call onSave callback if provided
    if (onSave) {
      onSave(formData);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Car Reception Sheet</CardTitle>
              <CardDescription>
                Appointment {appointment.appointmentNumber} — {appointment.vehicleMake} {appointment.vehicleModel}
                {' '}
                ({appointment.vehiclePlate})
              </CardDescription>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Customer Information - Read-only */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-3">Customer Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600">Customer</p>
                <p className="font-semibold text-slate-900">{appointment.customerName}</p>
              </div>
              <div>
                <p className="text-sm text-slate-600">Phone</p>
                <p className="font-semibold text-slate-900">{appointment.customerPhone}</p>
              </div>
            </div>
          </div>

          {/* Vehicle Information - Read-only */}
          <div>
            <h3 className="font-semibold text-slate-900 mb-3">Vehicle Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-600">Make & Model</p>
                <p className="font-semibold text-slate-900">
                  {appointment.vehicleMake} {appointment.vehicleModel}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600">License Plate</p>
                <p className="font-semibold text-slate-900">{appointment.vehiclePlate}</p>
              </div>
            </div>
          </div>

          {/* Reception Checklist */}
          <div className="border-t pt-6">
            <h3 className="font-semibold text-slate-900 mb-4">Vehicle Reception Checklist</h3>

            <div className="space-y-4">
              {/* Mileage */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Odometer Reading (km) *
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.mileageOnArrival}
                  onChange={e => {
                    setFormData(prev => ({ ...prev, mileageOnArrival: parseInt(e.target.value) || 0 }));
                    if (errors.mileageOnArrival) {
                      setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.mileageOnArrival;
                        return newErrors;
                      });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                  placeholder="0"
                />
                {errors.mileageOnArrival && (
                  <p className="text-sm text-red-600 mt-1">{errors.mileageOnArrival}</p>
                )}
              </div>

              {/* Fuel Level */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Fuel Level</label>
                <FuelGaugeSelector
                  level={formData.fuelLevel}
                  onChange={e => setFormData(prev => ({ ...prev, fuelLevel: e }))}
                />
              </div>

              {/* Vehicle Condition */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Vehicle Condition on Arrival *
                </label>
                <textarea
                  value={formData.vehicleCondition}
                  onChange={e => {
                    setFormData(prev => ({ ...prev, vehicleCondition: e.target.value }));
                    if (errors.vehicleCondition) {
                      setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.vehicleCondition;
                        return newErrors;
                      });
                    }
                  }}
                  placeholder="Note overall condition: paint condition, dents, scratches, interior cleanliness, etc."
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm h-20"
                />
                {errors.vehicleCondition && (
                  <p className="text-sm text-red-600 mt-1">{errors.vehicleCondition}</p>
                )}
              </div>

              {/* Damage Notes */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Pre-Existing Damage / Observations (Optional)
                </label>
                <textarea
                  value={formData.damageNotes}
                  onChange={e => setFormData(prev => ({ ...prev, damageNotes: e.target.value }))}
                  placeholder="Document any existing damage, dents, scratches, glass damage, upholstery issues, etc."
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm h-20"
                />
              </div>

              {/* Receptionist Name */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Received By (Receptionist Name) *
                </label>
                <input
                  type="text"
                  value={formData.receivedByName}
                  onChange={e => {
                    setFormData(prev => ({ ...prev, receivedByName: e.target.value }));
                    if (errors.receivedByName) {
                      setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.receivedByName;
                        return newErrors;
                      });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                  placeholder={currentUserName}
                />
                {errors.receivedByName && (
                  <p className="text-sm text-red-600 mt-1">{errors.receivedByName}</p>
                )}
              </div>
            </div>
          </div>

          {/* Signature Section */}
          <div className="border-t pt-6">
            <h3 className="font-semibold text-slate-900 mb-4">Customer Signature</h3>

            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Please sign below to acknowledge receipt of your vehicle in the condition noted above.
              </p>

              {/* Signature Canvas */}
              <div className="border-2 border-dashed border-slate-300 rounded-lg overflow-hidden bg-white">
                <canvas
                  ref={signatureCanvasRef}
                  onMouseDown={handleSignatureStart}
                  onMouseMove={handleSignatureMove}
                  onMouseUp={handleSignatureEnd}
                  onMouseLeave={handleSignatureEnd}
                  style={{ cursor: 'crosshair', width: '100%', height: '150px', display: 'block' }}
                  className="bg-white"
                />
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleSaveSignature}
                  variant="outline"
                  size="sm"
                  className="text-blue-600 border-blue-200"
                >
                  Save Signature
                </Button>
                <Button
                  onClick={clearSignature}
                  variant="outline"
                  size="sm"
                  className="text-slate-600"
                >
                  Clear
                </Button>
              </div>

              {formData.customerSignatureBase64 && (
                <div className="p-2 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
                  <div className="h-4 w-4 rounded-full bg-green-500" />
                  <p className="text-sm text-green-700">Signature captured</p>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="border-t pt-6 flex gap-3 justify-end">
            {onClose && (
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
            )}
            <Button
              onClick={handleSubmit}
              className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Generate & Print PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Info Banner */}
      <div className="flex gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-blue-700">
          The reception sheet documents the vehicle's condition on arrival. Keep a copy for your records and provide
          one to the customer as acknowledgment of handover.
        </p>
      </div>
    </div>
  );
}
