/**
 * Job Card Status Progression
 * Single source of truth for status enum and page routing
 * Each status appears on exactly one page in the workflow
 */

export enum JobCardStatus {
  CHECKED_IN = 'CHECKED_IN',
  AWAITING_PRE_INSPECTION = 'AWAITING_PRE_INSPECTION',
  PRE_INSPECTION_COMPLETE = 'PRE_INSPECTION_COMPLETE',
  QUOTATION_RAISED = 'QUOTATION_RAISED',
  AWAITING_APPROVAL = 'AWAITING_APPROVAL',
  APPROVED = 'APPROVED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  INVOICED = 'INVOICED',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
}

/**
 * Status-to-Page Mapping
 * Defines which status(es) appear on each page
 * Used to enforce single-status-per-page rule
 */
export const JOB_CARD_STATUS_PAGES: Record<JobCardStatus, string> = {
  [JobCardStatus.CHECKED_IN]: 'check-in',
  [JobCardStatus.AWAITING_PRE_INSPECTION]: 'inspection/walk-around',
  [JobCardStatus.PRE_INSPECTION_COMPLETE]: 'inspection/pre-inspection',
  [JobCardStatus.QUOTATION_RAISED]: 'quotations',
  [JobCardStatus.AWAITING_APPROVAL]: 'quotations',
  [JobCardStatus.APPROVED]: 'jobs/approved',
  [JobCardStatus.IN_PROGRESS]: 'jobs/progress',
  [JobCardStatus.COMPLETED]: 'jobs/completed',
  [JobCardStatus.INVOICED]: 'invoicing/pending-payment',
  [JobCardStatus.PARTIALLY_PAID]: 'invoicing/pending-payment',
  [JobCardStatus.PAID]: 'invoicing/payment-history',
};

/**
 * Get the page route for a given job card status
 * @param status JobCardStatus enum value
 * @returns Route path for this status
 */
export function getPageForStatus(status: JobCardStatus): string {
  return JOB_CARD_STATUS_PAGES[status] || 'unknown';
}

/**
 * Get all statuses that appear on a specific page
 * @param page Route path
 * @returns Array of statuses for this page
 */
export function getStatusesForPage(page: string): JobCardStatus[] {
  return Object.entries(JOB_CARD_STATUS_PAGES)
    .filter(([, pagePath]) => pagePath === page)
    .map(([status]) => status as JobCardStatus);
}

/**
 * Check if a status transition is valid
 * Follows the progression: CHECKED_IN → ... → PAID
 */
export const VALID_STATUS_TRANSITIONS: Record<JobCardStatus, JobCardStatus[]> = {
  [JobCardStatus.CHECKED_IN]: [JobCardStatus.AWAITING_PRE_INSPECTION],
  [JobCardStatus.AWAITING_PRE_INSPECTION]: [JobCardStatus.PRE_INSPECTION_COMPLETE],
  [JobCardStatus.PRE_INSPECTION_COMPLETE]: [JobCardStatus.QUOTATION_RAISED],
  [JobCardStatus.QUOTATION_RAISED]: [JobCardStatus.AWAITING_APPROVAL],
  [JobCardStatus.AWAITING_APPROVAL]: [JobCardStatus.APPROVED],
  [JobCardStatus.APPROVED]: [JobCardStatus.IN_PROGRESS],
  [JobCardStatus.IN_PROGRESS]: [JobCardStatus.COMPLETED],
  [JobCardStatus.COMPLETED]: [JobCardStatus.INVOICED],
  [JobCardStatus.INVOICED]: [JobCardStatus.PARTIALLY_PAID, JobCardStatus.PAID],
  [JobCardStatus.PARTIALLY_PAID]: [JobCardStatus.PAID],
  [JobCardStatus.PAID]: [],
};

/**
 * Check if a status transition is allowed
 * @param from Current status
 * @param to Desired status
 * @returns true if transition is valid
 */
export function isValidTransition(from: JobCardStatus, to: JobCardStatus): boolean {
  return VALID_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
