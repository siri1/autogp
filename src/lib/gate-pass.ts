import { jsPDF } from 'jspdf';
import { Job } from './quotation-invoice';

export interface GatePass {
  gatePassNumber: string;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  vehiclePlate: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear?: number;
  jobNumber: string;
  invoiceNumber: string;
  mileageOut: number;
  technicianName?: string;
  notes?: string;
}

export const generateGatePassNumber = (index: number) => {
  const year = new Date().getFullYear();
  return `GP-${year}-${String(index + 1).padStart(5, '0')}`;
};

export const createGatePass = (job: Job, invoiceNumber: string, mileageOut: number): GatePass => {
  const now = new Date();
  return {
    gatePassNumber: generateGatePassNumber(Math.floor(Math.random() * 100000)),
    date: now.toISOString().split('T')[0],
    time: now.toTimeString().slice(0, 5),
    customerName: job.customerName,
    customerPhone: '', // Would need to pass from order
    vehiclePlate: job.vehiclePlate,
    vehicleMake: job.vehicleMake,
    vehicleModel: job.vehicleModel,
    vehicleYear: job.vehicleYear,
    jobNumber: job.jobNumber,
    invoiceNumber: invoiceNumber,
    mileageOut: mileageOut,
    technicianName: job.assignedTechnicianName,
  };
};

export const exportGatePassToPDF = (gatePass: GatePass) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  
  // Header
  doc.setFontSize(18);
  doc.setFont('', 'bold');
  doc.text('GATE PASS', pageWidth / 2, 20, { align: 'center' });
  
  // Gate Pass Number & Date/Time
  doc.setFontSize(10);
  doc.setFont('', 'normal');
  doc.text(`Gate Pass #: ${gatePass.gatePassNumber}`, 20, 35);
  doc.text(`Date: ${gatePass.date}`, 20, 42);
  doc.text(`Time: ${gatePass.time}`, 20, 49);
  
  // Divider
  doc.setDrawColor(200);
  doc.line(20, 55, pageWidth - 20, 55);
  
  // Customer Section
  doc.setFont('', 'bold');
  doc.setFontSize(11);
  doc.text('CUSTOMER INFORMATION', 20, 65);
  doc.setFont('', 'normal');
  doc.setFontSize(10);
  doc.text(`Name: ${gatePass.customerName || 'N/A'}`, 20, 73);
  doc.text(`Phone: ${gatePass.customerPhone || 'N/A'}`, 20, 80);

  // Vehicle Section
  doc.setFont('', 'bold');
  doc.setFontSize(11);
  doc.text('VEHICLE INFORMATION', 20, 92);
  doc.setFont('', 'normal');
  doc.setFontSize(10);
  doc.text(`Plate: ${gatePass.vehiclePlate || 'N/A'}`, 20, 100);
  doc.text(`Make/Model: ${(gatePass.vehicleMake || '') + ' ' + (gatePass.vehicleModel || '')} (${gatePass.vehicleYear || 'N/A'})`, 20, 107);
  doc.text(`Mileage Out: ${(gatePass.mileageOut || 0).toLocaleString()} km`, 20, 114);

  // Job Section
  doc.setFont('', 'bold');
  doc.setFontSize(11);
  doc.text('SERVICE INFORMATION', 20, 126);
  doc.setFont('', 'normal');
  doc.setFontSize(10);
  doc.text(`Job #: ${gatePass.jobNumber || 'N/A'}`, 20, 134);
  doc.text(`Invoice #: ${gatePass.invoiceNumber || 'N/A'}`, 20, 141);
  doc.text(`Technician: ${gatePass.technicianName || 'N/A'}`, 20, 148);
  
  // Divider
  doc.line(20, 158, pageWidth - 20, 158);
  
  // Important Notice
  doc.setFont('', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(220, 38, 38); // Red
  doc.text('IMPORTANT', 20, 168);
  doc.setTextColor(0, 0, 0);
  doc.setFont('', 'normal');
  doc.setFontSize(9);
  const importantText = [
    '• Present this gate pass to the security guard at the exit',
    '• Keep this document with the invoice',
    '• Service work completed and invoiced',
    '• Vehicle inspection passed quality control'
  ];
  let yPos = 175;
  importantText.forEach(line => {
    doc.text(line, 20, yPos);
    yPos += 5;
  });
  
  // Footer
  doc.setFontSize(8);
  doc.setTextColor(128, 128, 128);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 20, pageHeight - 10);

  // Open PDF in new browser tab instead of downloading
  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  window.open(url, '_blank');
  // Release memory after tab opens
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
