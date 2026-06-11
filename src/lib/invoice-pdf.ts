import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface InvoiceItem {
  description: string;
  qty?: number;
  hours?: number;
  unitPrice: number;
  lineTotal: number;
  isLabor?: boolean;
}

interface InvoicePDF {
  invoiceNumber: string;
  jobNumber: string;
  customerName: string;
  vehiclePlate: string;
  vehicleMake: string;
  vehicleModel: string;
  issuedAt: string | Date;
  dueDate: string | Date | null;
  subtotal: number;
  taxAmount: number;
  total: number;
  items: InvoiceItem[];
  paymentMethod?: string;
  paymentDate?: string | Date;
  paymentNotes?: string;
}

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('pt-AO', {
    style: 'currency',
    currency: 'AOA',
  }).format(value);
};

const formatDate = (date: string | Date): string => {
  return new Date(date).toLocaleDateString('pt-AO');
};

const formatDateShort = (date: string | Date): string => {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

export const generateInvoicePDF = (invoice: InvoicePDF): string => {
  try {
    const doc = new jsPDF({
      orientation: 'p',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    let yPos = margin;

    // ===== HEADER SECTION =====
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('AutoGP - Serviços Automóveis', margin, yPos);
    yPos += 7;

    // Company details
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    doc.text('Luanda, Angola | Tel: +244 923 190 809', margin, yPos);
    yPos += 5;

    // Divider
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 5;

    // ===== DOCUMENT TYPE AND DATE =====
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('FACTURA', margin, yPos);
    yPos += 6;

    // Two-column info section
    const col1X = margin;
    const col2X = pageWidth / 2;

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(60, 60, 60);
    doc.text('Nº de Factura:', col1X, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(invoice.invoiceNumber, col1X + 40, yPos);

    doc.setFont('helvetica', 'bold');
    doc.text('Data:', col2X, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(formatDateShort(invoice.issuedAt), col2X + 40, yPos);
    yPos += 5;

    doc.setFont('helvetica', 'bold');
    doc.text('Nº de Trabalho:', col1X, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(invoice.jobNumber, col1X + 40, yPos);

    if (invoice.dueDate) {
      doc.setFont('helvetica', 'bold');
      doc.text('Vencimento:', col2X, yPos);
      doc.setFont('helvetica', 'normal');
      doc.text(formatDateShort(invoice.dueDate), col2X + 40, yPos);
    }
    yPos += 8;

    // ===== CUSTOMER AND VEHICLE DETAILS =====
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('CLIENTE', margin, yPos);
    doc.text('VEÍCULO', col2X, yPos);
    yPos += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text(invoice.customerName, margin, yPos);
    doc.text(`${invoice.vehicleMake} ${invoice.vehicleModel}`, col2X, yPos);
    yPos += 5;
    doc.text(`Matrícula: ${invoice.vehiclePlate}`, margin, yPos);
    yPos += 6;

    // ===== ITEMS TABLE =====
    const tableData = invoice.items.map(item => [
      item.description,
      item.isLabor ? `${item.hours || 0}h` : `${item.qty || 1}`,
      formatCurrency(item.unitPrice),
      formatCurrency(item.lineTotal),
    ]);

    autoTable(doc, {
      startY: yPos,
      head: [['Descrição', 'Qtd/Hrs', 'Preço Unit.', 'Total']],
      body: tableData,
      headStyles: {
        fillColor: [220, 220, 220],
        textColor: [30, 41, 59],
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [0, 0, 0],
      },
      columnStyles: {
        1: { halign: 'center' },
        2: { halign: 'right' },
        3: { halign: 'right' },
      },
      margin: { left: margin, right: margin },
    });

    yPos = (doc as any).lastAutoTable.finalY + 8;

    // ===== TOTALS SECTION =====
    const totalWidth = 60;
    const totalsX = pageWidth - margin - totalWidth;

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 0, 0);

    doc.text('Bruto:', totalsX, yPos);
    doc.text(formatCurrency(invoice.subtotal), pageWidth - margin - 2, yPos, { align: 'right' });
    yPos += 4;

    doc.text('I.V.A. (14%):', totalsX, yPos);
    doc.text(formatCurrency(invoice.taxAmount), pageWidth - margin - 2, yPos, { align: 'right' });
    yPos += 5;

    // Total box
    doc.setFillColor(30, 41, 59);
    doc.rect(totalsX - 2, yPos - 4, totalWidth + 2, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Total:', totalsX, yPos);
    doc.text(formatCurrency(invoice.total), pageWidth - margin - 2, yPos, { align: 'right' });
    yPos += 10;

    // ===== PAYMENT INFO (if paid) =====
    if (invoice.paymentMethod && invoice.paymentDate) {
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('Informação de Pagamento', margin, yPos);
      yPos += 5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      doc.text(`Método: ${invoice.paymentMethod}`, margin, yPos);
      yPos += 4;
      doc.text(`Data: ${formatDate(invoice.paymentDate)}`, margin, yPos);
      if (invoice.paymentNotes) {
        yPos += 4;
        doc.text(`Nº/Ref: ${invoice.paymentNotes}`, margin, yPos);
      }
    }

    // ===== FOOTER =====
    const footerY = pageHeight - 25;
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, footerY, pageWidth - margin, footerY);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    doc.text('Contas Bancárias: BFA AO06.0006.0000.0213.6565.3024.1 | STD AO06.0060.0190.0100.1780.5660.2', margin, footerY + 4);
    doc.text('Prazo de pagamento: 30 dias após emissão | Gerado por AutoGP', margin, pageHeight - 6);

    const pdfOutput = doc.output('dataurlstring');
    return pdfOutput;
  } catch (error) {
    console.error('PDF generation error:', error);
    throw error;
  }
};
