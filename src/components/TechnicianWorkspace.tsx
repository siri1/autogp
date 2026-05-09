"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Wrench, ChevronRight, AlertCircle } from 'lucide-react';
import ClockingPanel from '@/components/ClockingPanel';
import type { VehicleInService } from '@/components/VehiclesInService';
import type { QuotationItem } from '@/lib/quotation-invoice';

interface TechnicianWorkspaceProps {
  vehicle: VehicleInService | null;
  jobItems: QuotationItem[];
  onClockingComplete?: (clockingData: any) => void;
  onWorkComplete?: () => void;
}

export default function TechnicianWorkspace({
  vehicle,
  jobItems,
  onClockingComplete,
  onWorkComplete,
}: TechnicianWorkspaceProps) {
  const [showClocking, setShowClocking] = useState(false);

  if (!vehicle) {
    return (
      <Card className="bg-slate-50 border-slate-200">
        <CardContent className="py-12 text-center">
          <Wrench className="h-12 w-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500">No vehicle assigned for work</p>
        </CardContent>
      </Card>
    );
  }

  const frtHours = jobItems
    .filter(item => item.isLabor)
    .reduce((sum, item) => sum + (item.frtHours || 0), 0);

  return (
    <div className="space-y-4">
      {/* Current Job Header */}
      <Card className="border-2 border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50">
        <CardContent className="pt-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Wrench className="h-5 w-5 text-orange-600" />
                <h2 className="text-2xl font-bold text-slate-900">{vehicle.jobNumber}</h2>
              </div>
              <div className="space-y-1 text-sm">
                <p>
                  <span className="text-slate-600">Vehicle:</span>
                  <span className="font-semibold ml-2">
                    {vehicle.make} {vehicle.model} • {vehicle.plate}
                  </span>
                </p>
                <p>
                  <span className="text-slate-600">Owner:</span>
                  <span className="font-semibold ml-2">
                    {vehicle.ownerName} • {vehicle.ownerPhone}
                  </span>
                </p>
                <p>
                  <span className="text-slate-600">Service:</span>
                  <span className="font-semibold ml-2">{vehicle.serviceType}</span>
                </p>
                <p>
                  <span className="text-slate-600">Bay:</span>
                  <span className="font-semibold ml-2">
                    {vehicle.bayNumber ? `Bay ${vehicle.bayNumber}` : 'Not assigned'}
                  </span>
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge className="text-lg px-3 py-1 mb-2 bg-blue-100 text-blue-700">
                {vehicle.stage === 'on-bay' ? 'In Progress' : 'Ready'}
              </Badge>
              <div className="text-sm text-slate-600 mt-2">
                Est. Completion: {vehicle.estimatedCompletion}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Job Items Summary */}
      {jobItems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Work Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {jobItems.map((item, idx) => (
                <div key={item.id} className="flex items-start justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                        item.isLabor
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {item.isLabor ? 'Labour' : 'Part'}
                      </span>
                      <p className="font-medium text-slate-900">{item.description}</p>
                    </div>
                    <div className="flex gap-4 mt-2 text-xs text-slate-600">
                      <span>Qty: {item.quantity}</span>
                      {item.isLabor && item.frtHours && (
                        <span>FRT: {item.frtHours}h</span>
                      )}
                      <span>Total: AOA {(item.total || 0).toLocaleString('pt-AO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                  {item.isLabor && (
                    <Badge variant="outline" className="ml-2">
                      {item.payType || 'customer-pay'}
                    </Badge>
                  )}
                </div>
              ))}
            </div>

            {/* FRT Hours Summary */}
            {frtHours > 0 && (
              <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm font-semibold text-slate-900 mb-1">Total FRT Hours Allocated</p>
                <p className="text-2xl font-bold text-blue-600">{frtHours.toFixed(1)} hours</p>
                <p className="text-xs text-slate-600 mt-2">
                  Track your actual working time using the clocking system below
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Clocking Section */}
      {showClocking && (
        <>
          <ClockingPanel
            jobId={vehicle.id}
            jobNumber={vehicle.jobNumber}
            technicianName={vehicle.technicianName}
            vehiclePlate={vehicle.plate}
            frtHours={frtHours}
            onClockingChange={(data) => {
              if (onClockingComplete) {
                onClockingComplete(data);
              }
              setShowClocking(false);
            }}
          />

          <Card className="bg-amber-50 border-amber-200">
            <CardContent className="pt-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                <div className="text-sm text-amber-800">
                  <p className="font-semibold">Clocking is active</p>
                  <p className="text-xs mt-1">All activities will be recorded and tracked for invoicing.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        {!showClocking ? (
          <>
            <Button
              onClick={() => setShowClocking(true)}
              className="flex-1 bg-orange-600 hover:bg-orange-700 text-white h-11"
            >
              <Wrench className="h-4 w-4 mr-2" />
              Start Work (Clock In)
            </Button>
            {onWorkComplete && (
              <Button
                onClick={onWorkComplete}
                variant="outline"
                className="flex-1 h-11"
              >
                Skip Work Tracking
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </>
        ) : (
          <div className="w-full text-center py-4 text-sm text-slate-600">
            Clocking system is active. Complete clock out in the panel above.
          </div>
        )}
      </div>
    </div>
  );
}
