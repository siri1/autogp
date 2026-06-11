import jsPDF from 'jspdf';

interface AppointmentSlipData {
  appointmentNumber: string;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  vehicleMake: string;
  vehicleModel: string;
  vehiclePlate: string;
  vehicleYear?: number;
  serviceAdvisorName?: string;
  assignedTechnicianName?: string;
  serviceType: string;
  description: string;
  notes?: string;
}

export const generateAppointmentSlipPDF = (appointment: AppointmentSlipData) => {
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

  // Header: Workshop info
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

  // Divider
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // Title
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('APPOINTMENT CONFIRMATION', margin, yPos);
  yPos += 8;

  // Appointment number (large)
  doc.setFontSize(16);
  doc.setTextColor(0, 102, 204);
  doc.text(appointment.appointmentNumber, margin, yPos);
  doc.setTextColor(0, 0, 0);
  yPos += 10;

  // Divider
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // Two-column layout
  const colWidth = (contentWidth - 3) / 2;
  const col2X = margin + colWidth + 3;

  // Left column: Customer and contact
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Customer Details', margin, yPos);
  doc.setFont('helvetica', 'normal');
  yPos += 5;
  doc.setFontSize(8);
  doc.text(`Customer: ${appointment.customerName}`, margin, yPos);
  yPos += 4;
  doc.text(`Phone: ${appointment.customerPhone}`, margin, yPos);
  yPos += 6;

  // Vehicle details in left column
  doc.setFont('helvetica', 'bold');
  doc.text('Vehicle', margin, yPos);
  doc.setFont('helvetica', 'normal');
  yPos += 4;
  const vehicleYear = appointment.vehicleYear ? ` (${appointment.vehicleYear})` : '';
  doc.text(`${appointment.vehicleMake} ${appointment.vehicleModel}${vehicleYear}`, margin, yPos);
  yPos += 4;
  doc.text(`Plate: ${appointment.vehiclePlate}`, margin, yPos);

  // Right column: Appointment details
  doc.setFont('helvetica', 'bold');
  doc.text('Appointment Details', col2X, yPos - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  // Format date nicely
  const appointmentDate = new Date(appointment.date + 'T12:00:00');
  const formattedDate = appointmentDate.toLocaleDateString('pt-AO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.text(`Date: ${formattedDate}`, col2X, yPos - 9);
  doc.text(`Time: ${appointment.time}`, col2X, yPos - 5);

  if (appointment.serviceAdvisorName) {
    doc.text(`Advisor: ${appointment.serviceAdvisorName}`, col2X, yPos - 1);
  }
  if (appointment.assignedTechnicianName) {
    doc.text(`Technician: ${appointment.assignedTechnicianName}`, col2X, yPos + 3);
  }

  yPos += 20;

  // Divider
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // Service information
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Service Information', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  yPos += 5;

  doc.text(`Service Type: ${appointment.serviceType}`, margin, yPos);
  yPos += 5;

  doc.text('Reported Issue:', margin, yPos);
  yPos += 4;
  const issueLines = doc.splitTextToSize(appointment.description, contentWidth - 4);
  doc.text(issueLines, margin + 2, yPos);
  yPos += issueLines.length * 3 + 2;

  if (appointment.notes) {
    doc.setFont('helvetica', 'bold');
    doc.text('Additional Notes:', margin, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
    const noteLines = doc.splitTextToSize(appointment.notes, contentWidth - 4);
    doc.text(noteLines, margin + 2, yPos);
    yPos += noteLines.length * 3 + 2;
  }

  // Divider
  yPos += 3;
  doc.setLineWidth(0.5);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5;

  // Footer
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  const footerLines = [
    'Please arrive 10 minutes before your scheduled time.',
    'For changes or inquiries, call: +244 923 456 789',
  ];
  footerLines.forEach((line, idx) => {
    doc.text(line, margin, yPos + idx * 4);
  });

  // Generate and open
  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
