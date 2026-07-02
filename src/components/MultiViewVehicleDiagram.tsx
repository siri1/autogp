'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Eye, ChevronLeft, ChevronRight,
} from 'lucide-react';
import type { DamageMarker, DamageSeverity } from '@/lib/vehicle-inspection';
import { severityFill, severityStroke } from '@/lib/vehicle-inspection';
import { getViewConfig, type VehicleViewType, TYRE_ZONES } from '@/lib/vehicle-diagrams';

interface MultiViewVehicleDiagramProps {
  markers: DamageMarker[];
  selectedZone: string | null;
  onZoneClick: (zoneId: string) => void;
  readonly?: boolean;
}

export default function MultiViewVehicleDiagram({
  markers,
  selectedZone,
  onZoneClick,
  readonly = false,
}: MultiViewVehicleDiagramProps) {
  const [activeView, setActiveView] = useState<VehicleViewType>('side');
  const [hovered, setHovered] = useState<string | null>(null);

  const views: VehicleViewType[] = ['top', 'front', 'side', 'rear'];
  const viewNames: Record<VehicleViewType, string> = {
    top: 'Top View',
    front: 'Front View',
    side: 'Side View',
    rear: 'Rear View',
  };

  const zoneMarkers = useCallback(
    (zoneId: string) => markers.filter(m => m.zone === zoneId),
    [markers]
  );

  const worstSeverity = (zoneId: string): DamageSeverity | null => {
    const zm = zoneMarkers(zoneId);
    if (zm.length === 0) return null;
    if (zm.some(m => m.severity === 'severe')) return 'severe';
    if (zm.some(m => m.severity === 'moderate')) return 'moderate';
    return 'minor';
  };

  const getFill = (zoneId: string) => {
    if (selectedZone === zoneId) return '#bfdbfe'; // blue-200
    const ws = worstSeverity(zoneId);
    if (ws) return severityFill(ws);
    if (hovered === zoneId && !readonly) return '#e2e8f0';
    return '#f1f5f9';
  };

  const getStroke = (zoneId: string) => {
    if (selectedZone === zoneId) return '#3b82f6';
    const ws = worstSeverity(zoneId);
    if (ws) return severityStroke(ws);
    return '#94a3b8';
  };

  const config = getViewConfig(activeView);
  const currentViewZones = config.zones;

  const handlePrevView = () => {
    const currentIndex = views.indexOf(activeView);
    const prevIndex = (currentIndex - 1 + views.length) % views.length;
    setActiveView(views[prevIndex]);
  };

  const handleNextView = () => {
    const currentIndex = views.indexOf(activeView);
    const nextIndex = (currentIndex + 1) % views.length;
    setActiveView(views[nextIndex]);
  };

  return (
    <div className="space-y-4">
      {/* View Selector */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={handlePrevView}
          className="h-8 w-8 p-0"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex-1 grid grid-cols-4 gap-2">
          {views.map(view => (
            <button
              key={view}
              onClick={() => setActiveView(view)}
              className={`py-2 px-3 text-xs font-medium rounded-lg transition-colors ${
                activeView === view
                  ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                  : 'bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200'
              }`}
            >
              <Eye className="h-3 w-3 inline mr-1" />
              {viewNames[view]}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleNextView}
          className="h-8 w-8 p-0"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Diagram Container */}
      <Card className="bg-gradient-to-br from-slate-50 to-slate-100">
        <CardContent className="p-6">
          <div className="w-full flex justify-center">
            <svg
              viewBox={config.viewBox}
              className="w-full max-w-sm select-none"
              style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.12))' }}
            >
              {/* Vehicle body background */}
              <defs>
                <linearGradient id="carGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style={{ stopColor: '#f1f5f9', stopOpacity: 1 }} />
                  <stop offset="100%" style={{ stopColor: '#e2e8f0', stopOpacity: 1 }} />
                </linearGradient>
              </defs>

              {/* Zones */}
              {currentViewZones.map(zone => {
                const count = zoneMarkers(zone.id).length;
                const isNarrow = zone.rotate;
                return (
                  <g key={zone.id}>
                    <polygon
                      points={zone.points}
                      fill={getFill(zone.id)}
                      stroke={getStroke(zone.id)}
                      strokeWidth={selectedZone === zone.id ? 2 : 1.5}
                      style={{
                        cursor: readonly ? 'default' : 'pointer',
                        transition: 'fill 0.15s',
                      }}
                      onClick={() => !readonly && onZoneClick(zone.id)}
                      onMouseEnter={() => !readonly && setHovered(zone.id)}
                      onMouseLeave={() => setHovered(null)}
                    />

                    {/* Damage count or zone label */}
                    {count > 0 ? (
                      <text
                        x={zone.labelX}
                        y={zone.labelY}
                        textAnchor="middle"
                        fontSize={isNarrow ? 9 : 10}
                        fontWeight="700"
                        fill={severityStroke(worstSeverity(zone.id)!)}
                        style={{ pointerEvents: 'none' }}
                        transform={
                          isNarrow ? `rotate(-90,${zone.labelX},${zone.labelY})` : undefined
                        }
                      >
                        {count}
                      </text>
                    ) : (
                      <text
                        x={zone.labelX}
                        y={zone.labelY + 4}
                        textAnchor="middle"
                        fontSize={7}
                        fill="#94a3b8"
                        style={{ pointerEvents: 'none' }}
                        transform={
                          isNarrow ? `rotate(-90,${zone.labelX},${zone.labelY})` : undefined
                        }
                      >
                        {zone.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* View labels */}
              <text
                x={parseInt(config.viewBox.split(' ')[2]) / 2}
                y={parseInt(config.viewBox.split(' ')[3]) - 10}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
                fontWeight="600"
              >
                {viewNames[activeView]}
              </text>
            </svg>
          </div>

          {/* Legend */}
          <div className="mt-6 grid grid-cols-3 gap-3 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fef08a', border: '1px solid #eab308' }} />
              <span className="text-slate-700">Minor</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fed7aa', border: '1px solid #f97316' }} />
              <span className="text-slate-700">Moderate</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded" style={{ backgroundColor: '#fecaca', border: '1px solid #ef4444' }} />
              <span className="text-slate-700">Severe</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Damage Summary */}
      {markers.length > 0 && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-blue-900 mb-2">
              Damage Summary: {markers.length} issue(s) found
            </p>
            <div className="space-y-1">
              {Array.from(
                new Map(markers.map(m => [m.zone, m])).entries()
              ).map(([zone, marker]) => {
                const count = markers.filter(m => m.zone === zone).length;
                const zones = currentViewZones.find(z => z.id === zone);
                return (
                  <div
                    key={zone}
                    className="flex items-center justify-between text-xs p-2 rounded bg-white/50"
                  >
                    <span className="font-medium text-slate-700">
                      {zones?.label || zone.replace('-', ' ').toUpperCase()}
                    </span>
                    <span className="text-blue-600 font-bold">{count}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
