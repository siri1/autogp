/**
 * Canonical Appointment Status Constants
 *
 * Single source of truth for all appointment workflow states.
 * These match the Prisma enum exactly.
 *
 * Workflow progression:
 * MARCACAO → RECEPCAO_CONFIRMADA → ORCAMENTACAO → ORCAMENTO_ACEITE
 * → ORDEM_SERVICO → TRABALHO_CONCLUIDO → FATURADO → PAGO
 *
 * Or at any point: → CANCELADO
 */

export const AppointmentStatus = {
  // Initial state
  MARCACAO: 'MARCACAO',

  // Reception phase
  RECEPCAO_CONFIRMADA: 'RECEPCAO_CONFIRMADA',

  // Quotation phase
  ORCAMENTACAO: 'ORCAMENTACAO',
  ORCAMENTO_ACEITE: 'ORCAMENTO_ACEITE',

  // Service phase
  ORDEM_SERVICO: 'ORDEM_SERVICO',
  TRABALHO_CONCLUIDO: 'TRABALHO_CONCLUIDO',

  // Invoicing phase
  FATURADO: 'FATURADO',
  PAGO: 'PAGO',

  // Terminal state
  CANCELADO: 'CANCELADO',
} as const;

export type AppointmentStatusType = typeof AppointmentStatus[keyof typeof AppointmentStatus];

/**
 * Module queue filters - which statuses belong in each queue
 */
export const ModuleQueues = {
  RECEPTION: [AppointmentStatus.MARCACAO],

  QUOTATION: [
    AppointmentStatus.ORCAMENTACAO,
    AppointmentStatus.ORCAMENTO_ACEITE,
  ],

  IN_SERVICE: [AppointmentStatus.ORDEM_SERVICO],

  WORK_COMPLETION: [AppointmentStatus.TRABALHO_CONCLUIDO],

  INVOICING: [
    AppointmentStatus.FATURADO,
    AppointmentStatus.PAGO,
  ],

  ARCHIVE: [AppointmentStatus.CANCELADO],
} as const;

/**
 * Status labels for UI display (PT-PT)
 */
export const StatusLabels: Record<AppointmentStatusType, string> = {
  [AppointmentStatus.MARCACAO]: 'Marcação',
  [AppointmentStatus.RECEPCAO_CONFIRMADA]: 'Recepção Confirmada',
  [AppointmentStatus.ORCAMENTACAO]: 'Orçamentação',
  [AppointmentStatus.ORCAMENTO_ACEITE]: 'Orçamento Aceite',
  [AppointmentStatus.ORDEM_SERVICO]: 'Ordem de Serviço',
  [AppointmentStatus.TRABALHO_CONCLUIDO]: 'Trabalho Concluído',
  [AppointmentStatus.FATURADO]: 'Faturado',
  [AppointmentStatus.PAGO]: 'Pago',
  [AppointmentStatus.CANCELADO]: 'Cancelado',
};

/**
 * Status colors for UI badges (Tailwind classes)
 */
export const StatusColors: Record<AppointmentStatusType, string> = {
  [AppointmentStatus.MARCACAO]: 'bg-blue-100 text-blue-800',
  [AppointmentStatus.RECEPCAO_CONFIRMADA]: 'bg-cyan-100 text-cyan-800',
  [AppointmentStatus.ORCAMENTACAO]: 'bg-orange-100 text-orange-800',
  [AppointmentStatus.ORCAMENTO_ACEITE]: 'bg-amber-100 text-amber-800',
  [AppointmentStatus.ORDEM_SERVICO]: 'bg-purple-100 text-purple-800',
  [AppointmentStatus.TRABALHO_CONCLUIDO]: 'bg-indigo-100 text-indigo-800',
  [AppointmentStatus.FATURADO]: 'bg-green-100 text-green-800',
  [AppointmentStatus.PAGO]: 'bg-emerald-100 text-emerald-800',
  [AppointmentStatus.CANCELADO]: 'bg-gray-100 text-gray-800',
};

/**
 * Lifecycle phases for the appointment stepper
 */
export const LifecyclePhases = [
  { status: AppointmentStatus.MARCACAO, label: 'Marcação', position: 0 },
  { status: AppointmentStatus.RECEPCAO_CONFIRMADA, label: 'Recepção', position: 1 },
  { status: AppointmentStatus.ORCAMENTACAO, label: 'Orçamento', position: 2 },
  { status: AppointmentStatus.ORCAMENTO_ACEITE, label: 'Aceite', position: 3 },
  { status: AppointmentStatus.ORDEM_SERVICO, label: 'Ordem', position: 4 },
  { status: AppointmentStatus.TRABALHO_CONCLUIDO, label: 'Conclusão', position: 5 },
  { status: AppointmentStatus.FATURADO, label: 'Faturação', position: 6 },
  { status: AppointmentStatus.PAGO, label: 'Pago', position: 7 },
] as const;

/**
 * Valid transitions - which statuses can transition to which other statuses
 */
export const ValidTransitions: Record<AppointmentStatusType, AppointmentStatusType[]> = {
  [AppointmentStatus.MARCACAO]: [AppointmentStatus.RECEPCAO_CONFIRMADA, AppointmentStatus.CANCELADO],
  [AppointmentStatus.RECEPCAO_CONFIRMADA]: [AppointmentStatus.ORCAMENTACAO, AppointmentStatus.CANCELADO],
  [AppointmentStatus.ORCAMENTACAO]: [AppointmentStatus.ORCAMENTO_ACEITE, AppointmentStatus.CANCELADO],
  [AppointmentStatus.ORCAMENTO_ACEITE]: [AppointmentStatus.ORDEM_SERVICO, AppointmentStatus.CANCELADO],
  [AppointmentStatus.ORDEM_SERVICO]: [AppointmentStatus.TRABALHO_CONCLUIDO, AppointmentStatus.CANCELADO],
  [AppointmentStatus.TRABALHO_CONCLUIDO]: [AppointmentStatus.FATURADO, AppointmentStatus.CANCELADO],
  [AppointmentStatus.FATURADO]: [AppointmentStatus.PAGO, AppointmentStatus.CANCELADO],
  [AppointmentStatus.PAGO]: [AppointmentStatus.CANCELADO],
  [AppointmentStatus.CANCELADO]: [], // Terminal state
};
