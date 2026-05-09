"use client";

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Mail, Printer, Save, X } from 'lucide-react';

interface PDFPreviewDialogProps {
  open: boolean;
  title: string;
  pdfUrl?: string; // Data URL or file path
  pdfContent?: React.ReactNode; // React component preview
  docType: 'invoice' | 'inspection' | 'gate-pass' | 'time-sheet' | 'receipt' | 'other';
  onClose: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
  onEmail?: () => void;
  onSave?: () => void;
  allowAdjustments?: boolean;
  adjustmentFields?: {
    label: string;
    type: 'number' | 'text' | 'textarea';
    value: string | number;
    onChange: (value: string | number) => void;
  }[];
}

export default function PDFPreviewDialog({
  open,
  title,
  pdfUrl,
  pdfContent,
  docType,
  onClose,
  onDownload,
  onPrint,
  onEmail,
  onSave,
  allowAdjustments,
  adjustmentFields,
}: PDFPreviewDialogProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePrint = async () => {
    setIsProcessing(true);
    try {
      if (pdfUrl) {
        const printWindow = window.open(pdfUrl, '_blank');
        if (printWindow) {
          printWindow.onload = () => {
            printWindow.print();
          };
        }
      }
      onPrint?.();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = async () => {
    setIsProcessing(true);
    try {
      if (pdfUrl) {
        const link = document.createElement('a');
        link.href = pdfUrl;
        link.download = `${docType}-${new Date().getTime()}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      onDownload?.();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEmail = () => {
    onEmail?.();
  };

  const handleSave = async () => {
    setIsProcessing(true);
    try {
      onSave?.();
    } finally {
      setIsProcessing(false);
    }
  };

  const docTypeLabels = {
    invoice: 'Invoice',
    inspection: 'Inspection Sheet',
    'gate-pass': 'Gate Pass',
    'time-sheet': 'Time Summary Sheet',
    receipt: 'Receipt',
    other: 'Document',
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>{docTypeLabels[docType]} Preview - {title}</span>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-5 w-5" />
            </button>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto bg-slate-100 p-4 rounded-lg">
          {pdfUrl ? (
            <iframe
              src={pdfUrl}
              className="w-full h-full border-0 bg-white"
              title="PDF Preview"
            />
          ) : pdfContent ? (
            <div className="bg-white p-8 rounded-lg h-full overflow-auto">
              {pdfContent}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-400">
              <p>No preview available</p>
            </div>
          )}
        </div>

        {/* Adjustment Fields (Optional) */}
        {allowAdjustments && adjustmentFields && adjustmentFields.length > 0 && (
          <div className="border-t pt-4 bg-slate-50 p-4 rounded">
            <h4 className="font-semibold text-sm mb-3 text-slate-900">Document Adjustments</h4>
            <div className="space-y-3">
              {adjustmentFields.map((field, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <label className="text-sm font-medium text-slate-700 min-w-32">
                    {field.label}
                  </label>
                  {field.type === 'textarea' ? (
                    <textarea
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded text-sm"
                      rows={2}
                    />
                  ) : (
                    <input
                      type={field.type}
                      value={field.value}
                      onChange={(e) => field.onChange(field.type === 'number' ? parseFloat(e.target.value) : e.target.value)}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded text-sm"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <DialogFooter className="flex gap-2 justify-between flex-wrap mt-4">
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex gap-1"
            >
              <X className="h-4 w-4" />
              Close
            </Button>
          </div>

          <div className="flex gap-2 flex-wrap">
            {onPrint && (
              <Button
                variant="outline"
                onClick={handlePrint}
                disabled={isProcessing}
                className="flex gap-1"
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
            )}

            {onDownload && (
              <Button
                variant="outline"
                onClick={handleDownload}
                disabled={isProcessing}
                className="flex gap-1"
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            )}

            {onEmail && (
              <Button
                variant="outline"
                onClick={handleEmail}
                disabled={isProcessing}
                className="flex gap-1 border-blue-300 text-blue-700"
              >
                <Mail className="h-4 w-4" />
                Email
              </Button>
            )}

            {onSave && (
              <Button
                onClick={handleSave}
                disabled={isProcessing}
                className="bg-orange-600 hover:bg-orange-700 text-white flex gap-1"
              >
                <Save className="h-4 w-4" />
                Save & Close
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
