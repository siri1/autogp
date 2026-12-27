/**
 * Service for managing notifications and alerts
 * Handles email, SMS, and in-app notifications
 */

export interface Notification {
  id?: string;
  userId?: number;
  email?: string;
  type: 'email' | 'sms' | 'in-app';
  subject?: string;
  message: string;
  template?: string;
  data?: Record<string, any>;
  sent: boolean;
  sentAt?: Date;
}

export interface EmailTemplate {
  name: string;
  subject: string;
  body: string;
  variables: string[];
}

/**
 * Email templates for various events
 */
export const EMAIL_TEMPLATES: Record<string, EmailTemplate> = {
  INVOICE_CREATED: {
    name: 'Invoice Created',
    subject: 'Nova Fatura: {{invoiceNumber}}',
    body: `
      <h2>Fatura {{invoiceNumber}}</h2>
      <p>Prezado {{customerName}},</p>
      <p>Sua fatura foi emitida e está pronta para pagamento.</p>
      <p><strong>Detalhes:</strong></p>
      <ul>
        <li>Número: {{invoiceNumber}}</li>
        <li>Data: {{invoiceDate}}</li>
        <li>Valor: {{amount}} AOA</li>
        <li>Data de Vencimento: {{dueDate}}</li>
      </ul>
      <p>Clique aqui para pagar: {{paymentLink}}</p>
    `,
    variables: ['invoiceNumber', 'customerName', 'invoiceDate', 'amount', 'dueDate', 'paymentLink']
  },

  INVOICE_OVERDUE: {
    name: 'Invoice Overdue Reminder',
    subject: 'Aviso: Fatura {{invoiceNumber}} Vencida',
    body: `
      <h2>Aviso de Fatura Vencida</h2>
      <p>Prezado {{customerName}},</p>
      <p>Sua fatura está vencida há {{daysOverdue}} dias.</p>
      <p><strong>Detalhes da Fatura:</strong></p>
      <ul>
        <li>Número: {{invoiceNumber}}</li>
        <li>Valor: {{amount}} AOA</li>
        <li>Data Vencimento: {{dueDate}}</li>
      </ul>
      <p>Por favor, regularize seu pagamento.</p>
    `,
    variables: ['invoiceNumber', 'customerName', 'daysOverdue', 'amount', 'dueDate']
  },

  APPOINTMENT_REMINDER: {
    name: 'Appointment Reminder',
    subject: 'Lembrete: Marcação em {{hours}} horas',
    body: `
      <h2>Lembrete de Marcação</h2>
      <p>Prezado {{customerName}},</p>
      <p>Sua marcação está agendada para {{appointmentDate}} às {{appointmentTime}}.</p>
      <p><strong>Detalhes:</strong></p>
      <ul>
        <li>Veículo: {{vehicleInfo}}</li>
        <li>Serviço: {{serviceType}}</li>
        <li>Local: {{branchAddress}}</li>
      </ul>
      <p>Por favor, compareça com antecedência.</p>
    `,
    variables: ['customerName', 'appointmentDate', 'appointmentTime', 'vehicleInfo', 'serviceType', 'branchAddress']
  },

  JOB_COMPLETED: {
    name: 'Job Completed',
    subject: 'Seu Serviço {{jobNumber}} foi Concluído',
    body: `
      <h2>Serviço Concluído</h2>
      <p>Prezado {{customerName}},</p>
      <p>Seu serviço foi concluído com sucesso!</p>
      <p><strong>Detalhes do Serviço:</strong></p>
      <ul>
        <li>Número: {{jobNumber}}</li>
        <li>Veículo: {{vehicleInfo}}</li>
        <li>Data Conclusão: {{completionDate}}</li>
      </ul>
      <p>Sua fatura será emitida em breve.</p>
    `,
    variables: ['customerName', 'jobNumber', 'vehicleInfo', 'completionDate']
  },

  PAYMENT_RECEIVED: {
    name: 'Payment Received',
    subject: 'Pagamento Recebido - {{invoiceNumber}}',
    body: `
      <h2>Confirmação de Pagamento</h2>
      <p>Prezado {{customerName}},</p>
      <p>Recebemos seu pagamento com sucesso!</p>
      <p><strong>Detalhes:</strong></p>
      <ul>
        <li>Fatura: {{invoiceNumber}}</li>
        <li>Valor: {{amount}} AOA</li>
        <li>Data Pagamento: {{paymentDate}}</li>
        <li>Método: {{paymentMethod}}</li>
      </ul>
      <p>Obrigado!</p>
    `,
    variables: ['customerName', 'invoiceNumber', 'amount', 'paymentDate', 'paymentMethod']
  }
};

/**
 * Queue a notification for sending
 */
export async function queueNotification(notification: Notification): Promise<string> {
  // In production, this would store in a database or queue service
  // For now, simulate with a simple ID
  const notificationId = `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  console.log(`Notification queued: ${notificationId}`, notification);

  return notificationId;
}

/**
 * Send email notification
 */
export async function sendEmailNotification(
  recipientEmail: string,
  templateName: string,
  variables: Record<string, string>
): Promise<boolean> {
  const template = EMAIL_TEMPLATES[templateName];
  if (!template) {
    console.error(`Email template not found: ${templateName}`);
    return false;
  }

  // Replace variables in template
  let subject = template.subject;
  let body = template.body;

  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g');
    subject = subject.replace(regex, value);
    body = body.replace(regex, value);
  });

  try {
    // In production, integrate with email service (SendGrid, AWS SES, etc.)
    console.log(`Sending email to ${recipientEmail}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);

    // Simulate successful send
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

/**
 * Send SMS notification
 */
export async function sendSMSNotification(
  phoneNumber: string,
  message: string
): Promise<boolean> {
  try {
    // In production, integrate with SMS service (Twilio, AWS SNS, etc.)
    console.log(`Sending SMS to ${phoneNumber}`);
    console.log(`Message: ${message}`);

    // Simulate successful send
    return true;
  } catch (error) {
    console.error('Failed to send SMS:', error);
    return false;
  }
}

/**
 * Send in-app notification
 */
export async function sendInAppNotification(
  userId: number,
  message: string,
  data?: Record<string, any>
): Promise<string> {
  const notificationId = `inapp-${Date.now()}`;

  console.log(`In-app notification for user ${userId}: ${message}`, data);

  // In production, store in database for retrieval via API
  return notificationId;
}

/**
 * Trigger notifications for invoice events
 */
export async function onInvoiceCreated(
  invoiceNumber: string,
  customerEmail: string,
  customerName: string,
  amount: number,
  dueDate: string
): Promise<void> {
  await sendEmailNotification(customerEmail, 'INVOICE_CREATED', {
    invoiceNumber,
    customerName,
    invoiceDate: new Date().toLocaleDateString('pt-AO'),
    amount: amount.toFixed(2),
    dueDate,
    paymentLink: `https://autogp.local/pay/${invoiceNumber}`
  });
}

/**
 * Trigger notifications for invoice overdue
 */
export async function onInvoiceOverdue(
  invoiceNumber: string,
  customerEmail: string,
  customerName: string,
  amount: number,
  dueDate: string,
  daysOverdue: number
): Promise<void> {
  await sendEmailNotification(customerEmail, 'INVOICE_OVERDUE', {
    invoiceNumber,
    customerName,
    daysOverdue: daysOverdue.toString(),
    amount: amount.toFixed(2),
    dueDate
  });
}

/**
 * Trigger appointment reminder (24 hours before)
 */
export async function onAppointmentReminder(
  customerEmail: string,
  customerPhone: string,
  customerName: string,
  appointmentDate: string,
  appointmentTime: string,
  vehicleInfo: string,
  serviceType: string,
  branchAddress: string
): Promise<void> {
  // Send email
  await sendEmailNotification(customerEmail, 'APPOINTMENT_REMINDER', {
    customerName,
    appointmentDate,
    appointmentTime,
    vehicleInfo,
    serviceType,
    branchAddress,
    hours: '24'
  });

  // Send SMS
  const smsMessage = `Lembrete: Sua marcação em ${appointmentDate} às ${appointmentTime}. ${branchAddress}`;
  await sendSMSNotification(customerPhone, smsMessage);
}

/**
 * Trigger job completion notification
 */
export async function onJobCompleted(
  customerEmail: string,
  customerName: string,
  jobNumber: string,
  vehicleInfo: string,
  completionDate: string
): Promise<void> {
  await sendEmailNotification(customerEmail, 'JOB_COMPLETED', {
    customerName,
    jobNumber,
    vehicleInfo,
    completionDate
  });
}

/**
 * Trigger payment received notification
 */
export async function onPaymentReceived(
  customerEmail: string,
  customerName: string,
  invoiceNumber: string,
  amount: number,
  paymentDate: string,
  paymentMethod: string
): Promise<void> {
  await sendEmailNotification(customerEmail, 'PAYMENT_RECEIVED', {
    customerName,
    invoiceNumber,
    amount: amount.toFixed(2),
    paymentDate,
    paymentMethod
  });
}

/**
 * Get all available email templates
 */
export function getAvailableTemplates(): string[] {
  return Object.keys(EMAIL_TEMPLATES);
}

/**
 * Render email template with variables
 */
export function renderEmailTemplate(
  templateName: string,
  variables: Record<string, string>
): { subject: string; body: string } | null {
  const template = EMAIL_TEMPLATES[templateName];
  if (!template) return null;

  let subject = template.subject;
  let body = template.body;

  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g');
    subject = subject.replace(regex, value);
    body = body.replace(regex, value);
  });

  return { subject, body };
}
