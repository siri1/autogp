import { z } from 'zod';

// Common validators
export const phoneSchema = z
  .string()
  .regex(/^\+?[\d\s\-()]{10,}$/, 'Invalid phone number')
  .optional();

export const emailSchema = z.string().email('Invalid email address');

export const plateSchema = z
  .string()
  .regex(/^[A-Z0-9\-]{6,10}$/i, 'Invalid vehicle plate format');

export const currencySchema = z
  .number()
  .positive('Amount must be positive')
  .multipleOf(0.01, 'Maximum 2 decimal places');

export const dateStringSchema = z
  .string()
  .refine(
    (date) => !isNaN(Date.parse(date)),
    'Invalid date format'
  );

export const timeSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'Time format must be HH:MM');

// Appointment Schema
export const CreateAppointmentSchema = z.object({
  customerId: z.number().int().positive('Customer ID required'),
  date: dateStringSchema,
  time: timeSchema,
  serviceType: z.enum([
    'GENERAL_SERVICE',
    'REPAIR',
    'WARRANTY',
    'BODY_WORK',
    'ELECTRICAL',
    'TYRES',
    'INSPECTION',
    'OTHER',
  ]),
  vehicleId: z.number().int().positive().optional(),
  notes: z.string().max(500).optional(),
});

// Job Schema
export const CreateJobSchema = z.object({
  jobNumber: z.string().min(1).max(50),
  customerId: z.number().int().positive(),
  customerName: z.string().min(1).max(100),
  vehicleMake: z.string().max(100).default(''),
  vehicleModel: z.string().max(100).default(''),
  startDate: z.string().default(() => new Date().toISOString().split('T')[0]),
  estimatedCompletionDate: z.string().default(() => new Date().toISOString().split('T')[0]),
  vehiclePlate: plateSchema,
  items: z
    .array(
      z.object({
        description: z.string().min(1).max(255),
        hours: z.number().positive().optional(),
        rate: currencySchema,
        quantity: z.number().positive().optional(),
      })
    )
    .min(1, 'At least one item required'),
  notes: z.string().max(1000).optional(),
});

// Invoice Schema
export const CreateInvoiceSchema = z.object({
  jobId: z.number().int().positive(),
  paymentTermsDays: z.number().int().min(0).max(365).optional(),
});

// Payment Schema
export const CreatePaymentSchema = z.object({
  invoiceId: z.number().int().positive(),
  amount: currencySchema,
  method: z.enum(['BANK_TRANSFER', 'CHEQUE', 'CASH', 'CREDIT_CARD']),
  reference: z.string().max(100).optional(),
  notes: z.string().max(500).optional(),
});

// Customer Schema
export const CreateCustomerSchema = z.object({
  name: z.string().min(1).max(100),
  email: emailSchema,
  phone: phoneSchema,
  customerType: z.enum(['CASH', 'CREDIT']),
  creditLimit: currencySchema.optional(),
});

// Export inferred types
export type CreateAppointment = z.infer<typeof CreateAppointmentSchema>;
export type CreateJob = z.infer<typeof CreateJobSchema>;
export type CreateInvoice = z.infer<typeof CreateInvoiceSchema>;
export type CreatePayment = z.infer<typeof CreatePaymentSchema>;
export type CreateCustomer = z.infer<typeof CreateCustomerSchema>;
