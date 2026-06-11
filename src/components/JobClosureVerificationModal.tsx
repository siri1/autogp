'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertCircle,
  CheckCircle2,
  Wrench,
  Package,
  FileText,
} from 'lucide-react';

interface JobClosureVerificationModalProps {
  isOpen: boolean;
  jobData: {
    jobNumber: string;
    vehiclePlate: string;
    vehicleMake: string;
    vehicleModel: string;
    customerName: string;
    assignedTechnicianName?: string;
    serviceAdvisorName?: string;
    items: Array<{
      description: string;
      quantity?: number;
      qty?: number;
      unitPrice: number;
      total: number;
      isLabor?: boolean;
    }>;
    subtotal: number;
    vatAmount: number;
    total: number;
  } | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isLoading?: boolean;
}

export default function JobClosureVerificationModal({
  isOpen,
  jobData,
  onClose,
  onConfirm,
  isLoading = false,
}: JobClosureVerificationModalProps) {
  const [checklist, setChecklist] = useState({
    partsComplete: false,
    labourComplete: false,
    vehicleReady: false,
    customerNotified: false,
  });

  const allChecked = Object.values(checklist).every(v => v === true);

  const handleCheckChange = (key: keyof typeof checklist) => {
    setChecklist(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleConfirm = async () => {
    if (allChecked) {
      await onConfirm();
      // Reset checklist for next use
      setChecklist({
        partsComplete: false,
        labourComplete: false,
        vehicleReady: false,
        customerNotified: false,
      });
    }
  };

  const fmtAOA = (n: number) => {
    try {
      return n.toLocaleString('pt-AO', { minimumFractionDigits: 0 }) + ' AOA';
    } catch {
      return n.toLocaleString('en-US', { minimumFractionDigits: 0 }) + ' AOA';
    }
  };

  if (!jobData) return null;

  const laborItems = jobData.items.filter((i: any) => i.isLabor);
  const partItems = jobData.items.filter((i: any) => !i.isLabor);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Verificação de Encerramento de Ordem de Trabalho</DialogTitle>
          <DialogDescription>
            Revise todos os detalhes antes de finalizar e prosseguir para faturação
          </DialogDescription>
        </DialogHeader>

        {jobData && (
          <div className="space-y-6">
            {/* Job Summary Section */}
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
              <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4" /> Detalhes da Ordem de Trabalho
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-500 text-xs uppercase">Número da Ordem</p>
                  <p className="font-semibold">{jobData.jobNumber}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs uppercase">Veículo</p>
                  <p className="font-semibold">{jobData.vehicleMake} {jobData.vehicleModel}</p>
                  <p className="text-slate-600 text-xs">{jobData.vehiclePlate}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs uppercase">Cliente</p>
                  <p className="font-semibold">{jobData.customerName}</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs uppercase">Técnico Responsável</p>
                  <p className="font-semibold">{jobData.assignedTechnicianName || 'Não atribuído'}</p>
                </div>
              </div>
            </div>

            {/* Labour Section */}
            {laborItems.length > 0 && (
              <div>
                <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                  <Wrench className="h-4 w-4" /> Mão-de-Obra ({laborItems.length})
                </h3>
                <div className="space-y-2 border rounded-lg overflow-hidden">
                  {laborItems.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 border-b last:border-b-0 hover:bg-slate-50">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{item.description}</p>
                        <p className="text-xs text-slate-500">{item.estimatedHours || item.hours || 0} horas</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{fmtAOA(item.total)}</p>
                        <p className="text-xs text-slate-500">{fmtAOA(item.unitPrice)}/h</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Parts Section */}
            {partItems.length > 0 && (
              <div>
                <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                  <Package className="h-4 w-4" /> Peças ({partItems.length})
                </h3>
                <div className="space-y-2 border rounded-lg overflow-hidden">
                  {partItems.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 border-b last:border-b-0 hover:bg-slate-50">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{item.description}</p>
                        <p className="text-xs text-slate-500">Qtd: {item.quantity || item.qty || 1}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{fmtAOA(item.total)}</p>
                        <p className="text-xs text-slate-500">{fmtAOA(item.unitPrice)}/un</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {jobData.items.length === 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
                <AlertCircle className="h-8 w-8 text-amber-600 mx-auto mb-2" />
                <p className="text-amber-800 font-medium">Nenhum serviço adicionado</p>
                <p className="text-sm text-amber-700">Esta ordem de trabalho será faturada com valor 0 AOA</p>
              </div>
            )}

            {/* Totals */}
            {jobData.items.length > 0 && (
              <div className="bg-slate-100 p-4 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-medium">{fmtAOA(jobData.subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">IVA (14%)</span>
                  <span className="font-medium">{fmtAOA(jobData.vatAmount)}</span>
                </div>
                <div className="flex justify-between text-lg border-t pt-2 font-bold">
                  <span>Total</span>
                  <span className="text-green-600">{fmtAOA(jobData.total)}</span>
                </div>
              </div>
            )}

            {/* Closure Checklist */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
              <p className="text-sm font-semibold text-blue-900">
                Antes de finalizar, confirme o seguinte:
              </p>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="parts"
                    checked={checklist.partsComplete}
                    onCheckedChange={() => handleCheckChange('partsComplete')}
                    className="mt-1"
                  />
                  <label
                    htmlFor="parts"
                    className="text-sm cursor-pointer flex-1"
                  >
                    Todas as peças foram capturadas e adicionadas
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="labour"
                    checked={checklist.labourComplete}
                    onCheckedChange={() => handleCheckChange('labourComplete')}
                    className="mt-1"
                  />
                  <label
                    htmlFor="labour"
                    className="text-sm cursor-pointer flex-1"
                  >
                    Todas as horas de trabalho foram registadas
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="ready"
                    checked={checklist.vehicleReady}
                    onCheckedChange={() => handleCheckChange('vehicleReady')}
                    className="mt-1"
                  />
                  <label
                    htmlFor="ready"
                    className="text-sm cursor-pointer flex-1"
                  >
                    O veículo está pronto para levantamento
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="notified"
                    checked={checklist.customerNotified}
                    onCheckedChange={() => handleCheckChange('customerNotified')}
                    className="mt-1"
                  />
                  <label
                    htmlFor="notified"
                    className="text-sm cursor-pointer flex-1"
                  >
                    O cliente foi notificado
                  </label>
                </div>
              </div>
            </div>

            {/* Status Indicator */}
            {allChecked && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <span className="text-green-700">Todos os requisitos foram cumpridos. Pode prosseguir para faturação.</span>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!allChecked || isLoading}
            className="bg-green-600 hover:bg-green-700 text-white gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isLoading ? 'Finalizando...' : 'Finalizar e Ir para Faturação'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
