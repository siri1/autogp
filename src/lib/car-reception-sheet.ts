import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface CarReceptionSheetData {
  appointmentNumber: string;
  receptionDate: string;
  receptionTime: string;
  customerName: string;
  customerPhone: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  vehicleYear?: number;
  mileageOnArrival: number;
  fuelLevel: string;
  vehicleCondition: string;
  damageNotes?: string;
  receivedByName: string;
  customerSignatureBase64?: string;
}

export const generateCarReceptionSheetPDF = (data: CarReceptionSheetData) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210; // A4 width in mm
  const pageHeight = 297; // A4 height in mm
  const margin = 15;
  const contentWidth = pageWidth - 2 * margin;

  let yPos = margin;

  // ── Header ────────────────────────────────────────────────────────────────
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('AutoGP Workshop Management', margin, yPos);
  yPos += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Luanda, Angola', margin, yPos);
  yPos += 3;
  doc.text('Phone: +244 923 456 789', margin, yPos);
  yPos += 8;

  // ── Divider ───────────────────────────────────────────────────────────────
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // ── Title ─────────────────────────────────────────────────────────────────
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('CAR RECEPTION SHEET', margin, yPos);
  yPos += 8;

  // ── Appointment & Reception Reference ─────────────────────────────────────
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Appointment: ${data.appointmentNumber}`, margin, yPos);
  yPos += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Reception Date: ${data.receptionDate} at ${data.receptionTime}`, margin, yPos);
  yPos += 5;
  doc.text(`Received by: ${data.receivedByName}`, margin, yPos);
  yPos += 8;

  // ── Divider ───────────────────────────────────────────────────────────────
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // ── Section 1: Customer Information ───────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Customer Information', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  yPos += 5;

  const customerData = [
    ['Customer Name:', data.customerName],
    ['Phone Number:', data.customerPhone],
  ];

  const colWidth = (contentWidth - 3) / 2;
  customerData.forEach((row, idx) => {
    doc.setFont('helvetica', 'bold');
    doc.text(row[0], margin, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(row[1], margin + colWidth / 2, yPos);
    yPos += 4;
  });
  yPos += 2;

  // ── Section 2: Vehicle Information ────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Vehicle Information', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  yPos += 5;

  const vehicleYear = data.vehicleYear ? ` (${data.vehicleYear})` : '';
  const vehicleData = [
    ['Make & Model:', `${data.vehicleMake} ${data.vehicleModel}${vehicleYear}`],
    ['License Plate:', data.vehiclePlate],
  ];

  vehicleData.forEach((row, idx) => {
    doc.setFont('helvetica', 'bold');
    doc.text(row[0], margin, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(row[1], margin + colWidth / 2, yPos);
    yPos += 4;
  });
  yPos += 2;

  // ── Divider ───────────────────────────────────────────────────────────────
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // ── Section 3: Reception Checklist ────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Vehicle Reception Checklist', margin, yPos);
  yPos += 6;

  // Mileage
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Odometer Reading (km):', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.mileageOnArrival.toString(), margin + 60, yPos);
  yPos += 5;

  // Fuel Level
  doc.setFont('helvetica', 'bold');
  doc.text('Fuel Level:', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.fuelLevel, margin + 60, yPos);
  yPos += 6;

  // ── Section 4: Vehicle Condition ──────────────────────────────────────────
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Vehicle Condition on Arrival', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  yPos += 5;

  const conditionLines = doc.splitTextToSize(data.vehicleCondition, contentWidth - 4);
  doc.text(conditionLines, margin + 2, yPos);
  yPos += conditionLines.length * 3 + 3;

  // ── Section 5: Damage Notes ───────────────────────────────────────────────
  if (data.damageNotes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Pre-Existing Damage / Observations', margin, yPos);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    yPos += 5;

    const damageLines = doc.splitTextToSize(data.damageNotes, contentWidth - 4);
    doc.text(damageLines, margin + 2, yPos);
    yPos += damageLines.length * 3 + 3;
  }

  // ── Signature Section ─────────────────────────────────────────────────────
  yPos += 3;
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Customer Acknowledgment', margin, yPos);
  yPos += 6;

  // Signature area
  if (data.customerSignatureBase64) {
    try {
      doc.addImage(data.customerSignatureBase64, 'PNG', margin, yPos, 40, 15);
      yPos += 18;
    } catch (e) {
      console.error('Error adding signature image:', e);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('[Signature image could not be rendered]', margin, yPos);
      yPos += 8;
    }
  } else {
    doc.setLineWidth(0.3);
    doc.line(margin, yPos + 12, margin + 40, yPos + 12);
    yPos += 15;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('Customer Signature', margin, yPos);
  yPos += 8;

  doc.text('I confirm that the vehicle details and condition recorded above are accurate.', margin, yPos);
  yPos += 4;
  doc.text('I acknowledge receipt of my vehicle in the condition noted.', margin, yPos);

  // ── Footer ────────────────────────────────────────────────────────────────
  yPos = pageHeight - 15;
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(
    `Generated on ${new Date().toLocaleDateString('pt-AO')} at ${new Date().toLocaleTimeString('pt-AO')}`,
    margin,
    yPos
  );
  doc.setTextColor(0, 0, 0);

  // ── Open PDF ──────────────────────────────────────────────────────────────
  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
