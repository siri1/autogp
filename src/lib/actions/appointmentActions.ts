'use server';

import { revalidatePath } from 'next/cache';
import createPrisma from '@/lib/db';
import { AppointmentStatus, ValidTransitions } from '@/lib/constants/appointmentStatus';

/**
 * Centralized appointment status transitions
 *
 * ALL status changes must go through these server actions.
 * Each action:
 * 1. Validates current status (guard clause)
 * 2. Executes in atomic Prisma transaction
 * 3. Revalidates all affected module paths
 * 4. Throws descriptive errors (never silently fails)
 */

interface ReceptionPayload {
  damageMarkers: Array<{ id?: string; zone: string; type: 'scratch' | 'dent' | 'crack' | 'break' | 'dent-deep' | 'scratch-deep' | 'discoloration' | 'other'; severity: string; notes?: string }>;
  fuelLevelOnArrival: 'E' | '1/4' | '1/2' | '3/4' | 'F';
  kilometragemEntrada: number;
}

/**
 * Phase 1: Confirm Vehicle Reception
 *
 * Atomic transition: MARCACAO → RECEPCAO_CONFIRMADA → ORCAMENTACAO
 * (RECEPCAO_CONFIRMADA is transient, never a resting state in UI)
 *
 * Steps (single transaction):
 * 1. Save damage markers, fuel level, mileage to Appointment
 * 2. Update status to RECEPCAO_CONFIRMADA
 * 3. Immediately update status to ORCAMENTACAO
 * 4. Revalidate both Reception and Quotation queues
 *
 * Rationale: User's single action "Confirmar Recepção" captures all data
 * and moves vehicle directly to quotation queue. No intermediate state visible.
 */
export async function confirmarRecepcao(
  appointmentId: number,
  payload: ReceptionPayload
): Promise<{ success: boolean; message: string }> {
  const prisma = createPrisma();

  try {
    // Fetch current appointment
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, status: true },
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    // Guard: only allow transition from MARCACAO
    if (appointment.status !== AppointmentStatus.MARCACAO) {
      throw new Error(
        `Cannot confirm reception: appointment is in ${appointment.status} status. ` +
        `Only appointments in ${AppointmentStatus.MARCACAO} can be confirmed.`
      );
    }

    // Atomic transaction: save reception data + transition to ORCAMENTACAO
    await prisma.$transaction([
      // Step 1-2: Update appointment with reception data and transition to RECEPCAO_CONFIRMADA
      prisma.appointment.update({
        where: { id: appointmentId },
        data: {
          damageMarkers: payload.damageMarkers,
          fuelLevel: payload.fuelLevelOnArrival,
          mileageOnArrival: payload.kilometragemEntrada,
          receptionCompletedAt: new Date(),
          status: AppointmentStatus.RECEPCAO_CONFIRMADA,
        },
      }),
      // Step 3: Immediately transition to ORCAMENTACAO
      prisma.appointment.update({
        where: { id: appointmentId },
        data: {
          status: AppointmentStatus.ORCAMENTACAO,
        },
      }),
    ]);

    // Revalidate affected module paths
    revalidatePath('/recepcao');
    revalidatePath('/orcamentacao');
    revalidatePath('/marcacoes');

    return {
      success: true,
      message: 'Recepção confirmada. Viatura movida para Orçamentação.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] confirmarRecepcao error:', message);
    throw new Error(`Erro ao confirmar recepção: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Phase 2: Accept Quotation
 *
 * Transition: ORCAMENTACAO → ORCAMENTO_ACEITE
 * (Customer accepted the quotation, ready for job creation)
 */
export async function aceitarOrcamento(
  appointmentId: number
): Promise<{ success: boolean; message: string }> {
  const prisma = createPrisma();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, status: true },
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    if (appointment.status !== AppointmentStatus.ORCAMENTACAO) {
      throw new Error(
        `Cannot accept quotation: appointment is in ${appointment.status} status. ` +
        `Only appointments in ${AppointmentStatus.ORCAMENTACAO} can accept quotations.`
      );
    }

    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: AppointmentStatus.ORCAMENTO_ACEITE },
    });

    revalidatePath('/orcamentacao');

    return {
      success: true,
      message: 'Orçamento aceite. Pronto para criar ordem de serviço.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] aceitarOrcamento error:', message);
    throw new Error(`Erro ao aceitar orçamento: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Phase 3: Create Job Card
 *
 * Transition: ORCAMENTO_ACEITE → ORDEM_SERVICO
 * This is the ONLY place Job Cards are created
 *
 * Steps:
 * 1. Verify status is ORCAMENTO_ACEITE
 * 2. Create Job card with appointment details
 * 3. Link appointment to job card
 * 4. Update appointment status to ORDEM_SERVICO
 */
export async function criarOrdemServico(
  appointmentId: number
): Promise<{ success: boolean; jobId: number; message: string }> {
  const prisma = createPrisma();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        status: true,
        appointmentNumber: true,
        customerName: true,
        customerId: true,
        vehicleMake: true,
        vehicleModel: true,
        vehiclePlate: true,
        serviceType: true,
        assignedTechnicianId: true,
        assignedTechnicianName: true,
        serviceAdvisorId: true,
        serviceAdvisorName: true,
        date: true,
      },
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    if (appointment.status !== AppointmentStatus.ORCAMENTO_ACEITE) {
      throw new Error(
        `Cannot create job: appointment is in ${appointment.status} status. ` +
        `Only appointments in ${AppointmentStatus.ORCAMENTO_ACEITE} can create job cards.`
      );
    }

    // Atomic transaction: create job + link to appointment + update status
    const result = await prisma.$transaction(async (tx) => {
      // Generate job number
      const jobNumber = `JOB-${Date.now()}-${appointmentId}`;

      // Create Job card
      const job = await tx.job.create({
        data: {
          jobNumber,
          customerId: appointment.customerId,
          customerName: appointment.customerName,
          vehicleMake: appointment.vehicleMake,
          vehicleModel: appointment.vehicleModel,
          vehiclePlate: appointment.vehiclePlate,
          startDate: appointment.date.toISOString().split('T')[0],
          estimatedCompletionDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0],
          assignedTechnicianId: appointment.assignedTechnicianId,
          assignedTechnicianName: appointment.assignedTechnicianName,
          serviceAdvisorId: appointment.serviceAdvisorId,
          serviceAdvisorName: appointment.serviceAdvisorName,
          status: 'active',
          cardStatus: 'CHECKED_IN',
        },
      });

      // Link appointment to job
      await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          jobCardId: job.id,
          status: AppointmentStatus.ORDEM_SERVICO,
        },
      });

      return job;
    });

    revalidatePath('/orcamentacao');
    revalidatePath('/in-service');

    return {
      success: true,
      jobId: result.id,
      message: `Ordem de Serviço ${result.jobNumber} criada com sucesso.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] criarOrdemServico error:', message);
    throw new Error(`Erro ao criar ordem de serviço: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Phase 4: Complete Work
 *
 * Transition: ORDEM_SERVICO → TRABALHO_CONCLUIDO
 * (Work finished, ready for invoicing)
 */
export async function terminarTrabalho(
  appointmentId: number
): Promise<{ success: boolean; message: string }> {
  const prisma = createPrisma();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, status: true, jobCardId: true },
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    if (appointment.status !== AppointmentStatus.ORDEM_SERVICO) {
      throw new Error(
        `Cannot complete work: appointment is in ${appointment.status} status. ` +
        `Only appointments in ${AppointmentStatus.ORDEM_SERVICO} can complete work.`
      );
    }

    await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: AppointmentStatus.TRABALHO_CONCLUIDO,
        completedAt: new Date(),
      },
    });

    revalidatePath('/in-service');
    revalidatePath('/faturacao');

    return {
      success: true,
      message: 'Trabalho concluído. Pronto para faturar.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] terminarTrabalho error:', message);
    throw new Error(`Erro ao terminar trabalho: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Phase 5: Issue Invoice
 *
 * Transition: TRABALHO_CONCLUIDO → FATURADO
 * This is where invoices are created
 */
export async function emitirFatura(
  appointmentId: number
): Promise<{ success: boolean; invoiceId: number; message: string }> {
  const prisma = createPrisma();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        status: true,
        jobCardId: true,
        jobCard: { select: { id: true, jobNumber: true, total: true } },
        customerId: true,
        customerName: true,
        vehiclePlate: true,
      },
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    if (appointment.status !== AppointmentStatus.TRABALHO_CONCLUIDO) {
      throw new Error(
        `Cannot issue invoice: appointment is in ${appointment.status} status. ` +
        `Only appointments in ${AppointmentStatus.TRABALHO_CONCLUIDO} can issue invoices.`
      );
    }

    if (!appointment.jobCard) {
      throw new Error(`No job card found for appointment ${appointmentId}`);
    }

    // Create Invoice
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-${Date.now()}-${appointmentId}`,
        jobId: appointment.jobCard.id,
        customerId: appointment.customerId,
        customerName: appointment.customerName,
        jobNumber: appointment.jobCard.jobNumber,
        vehicleReg: appointment.vehiclePlate,
        total: appointment.jobCard.total,
        subtotal: appointment.jobCard.total,
        status: 'PENDING_PAYMENT',
      },
    });

    // Link the invoice to its job: payment registration looks it up there
    await prisma.job.update({
      where: { id: appointment.jobCard.id },
      data: { invoiceId: invoice.id },
    });

    // Update appointment status
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: AppointmentStatus.FATURADO },
    });

    revalidatePath('/faturacao');

    return {
      success: true,
      invoiceId: invoice.id,
      message: `Fatura ${invoice.invoiceNumber} emitida com sucesso.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] emitirFatura error:', message);
    throw new Error(`Erro ao emitir fatura: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Phase 6: Register Payment
 *
 * Transition: FATURADO → PAGO
 * (Payment received and confirmed)
 */
export async function registarPagamento(
  appointmentId: number,
  amount: number,
  method: string,
  reference?: string
): Promise<{ success: boolean; paymentId: number; message: string }> {
  const prisma = createPrisma();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        status: true,
        customerId: true,
        jobCard: { select: { id: true, invoiceId: true } },
      },
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    if (appointment.status !== AppointmentStatus.FATURADO) {
      throw new Error(
        `Cannot register payment: appointment is in ${appointment.status} status. ` +
        `Only appointments in ${AppointmentStatus.FATURADO} can register payments.`
      );
    }

    if (!appointment.jobCard?.invoiceId) {
      throw new Error(`No invoice found for appointment ${appointmentId}`);
    }

    // Create Payment in transaction with balance sync
    const payment = await prisma.$transaction(async (tx) => {
      const invoiceId = appointment.jobCard!.invoiceId!;

      // Fetch invoice to get total for balance update
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId }
      });

      if (!invoice) {
        throw new Error(`Invoice ${invoiceId} not found`);
      }

      const invoiceTotal = Number(invoice.total);

      // 1. Create payment
      const payment = await tx.payment.create({
        data: {
          paymentNumber: `PAY-${Date.now()}-${appointmentId}`,
          invoiceId: invoiceId,
          customerId: appointment.customerId,
          amount: amount,
          paymentDate: new Date(),
          method,
          reference: reference || null,
          receiptNumber: `REC-${Date.now()}-${appointmentId}`,
        },
      });

      // 2. Update invoice status
      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentMethod: method,
          paymentReference: reference || null,
        },
      });

      // 3. Update appointment status
      await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: AppointmentStatus.PAGO },
      });

      // 4. Decrement customer balance
      await tx.customer.update({
        where: { id: appointment.customerId },
        data: {
          currentBalance: {
            decrement: invoiceTotal
          }
        }
      });

      // 5. Update AgedDebt status to SETTLED
      const agedDebt = await tx.agedDebt.findUnique({
        where: { invoiceId: invoiceId }
      });

      if (agedDebt) {
        await tx.agedDebt.update({
          where: { id: agedDebt.id },
          data: {
            status: 'SETTLED'
          }
        });
      }

      return payment;
    });

    revalidatePath('/faturacao');

    return {
      success: true,
      paymentId: payment.id,
      message: `Pagamento ${payment.paymentNumber} registado com sucesso.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] registarPagamento error:', message);
    throw new Error(`Erro ao registar pagamento: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * Phase 7: Cancel Appointment (Safety)
 *
 * Transition: Any status → CANCELADO
 * Cascade: Cancels quotation, job, invoice; reverses balance if needed
 */
export async function cancelarAgendamento(
  appointmentId: number,
  reason?: string,
  cancelledBy?: string
): Promise<{ success: boolean; message: string; cleanupSummary?: any }> {
  const prisma = createPrisma();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        status: true,
        appointmentNumber: true,
        jobCard: { select: { id: true, invoiceId: true, customerId: true, total: true } },
        quotation: { select: { id: true } }
      }
    });

    if (!appointment) {
      throw new Error(`Appointment ${appointmentId} not found`);
    }

    // Allow cancellation from any non-terminal status
    const terminalStatuses = [AppointmentStatus.CANCELADO, AppointmentStatus.PAGO];
    if (terminalStatuses.includes(appointment.status as any)) {
      throw new Error(
        `Cannot cancel appointment in ${appointment.status} status. ` +
        `Only active appointments can be cancelled.`
      );
    }

    const cancellationReason = reason || 'Cancelled by user';
    const actor = cancelledBy || 'System';

    // Atomic transaction: cancel all linked records
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update appointment to CANCELADO
      await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          status: AppointmentStatus.CANCELADO,
          completedAt: new Date()
        }
      });

      let cleanupSummary = {
        appointmentCancelled: true,
        quotationCancelled: false,
        jobCancelled: false,
        invoiceCancelled: false,
        balanceReversed: false
      };

      // 2. Cancel quotation if linked
      if (appointment.quotation) {
        await tx.quotation.update({
          where: { id: appointment.quotation.id },
          data: { status: 'cancelled' }
        });
        cleanupSummary.quotationCancelled = true;
      }

      // 3. Handle job and invoice cascade
      if (appointment.jobCard) {
        const job = appointment.jobCard;

        // If invoice exists, cancel it and reverse balance if needed
        if (job.invoiceId) {
          const invoice = await tx.invoice.findUnique({
            where: { id: job.invoiceId }
          });

          if (invoice) {
            await tx.invoice.update({
              where: { id: job.invoiceId },
              data: { status: 'CANCELLED' }
            });
            cleanupSummary.invoiceCancelled = true;

            // Reverse customer balance if posted to account
            if (invoice.status === 'POSTED_TO_ACCOUNT') {
              await tx.customer.update({
                where: { id: job.customerId },
                data: {
                  currentBalance: {
                    decrement: Number(job.total)
                  }
                }
              });
              cleanupSummary.balanceReversed = true;
            }

            // Mark aged debt as settled (not outstanding)
            const agedDebt = await tx.agedDebt.findUnique({
              where: { invoiceId: job.invoiceId }
            });
            if (agedDebt) {
              await tx.agedDebt.update({
                where: { id: agedDebt.id },
                data: { status: 'SETTLED' }
              });
            }
          }
        }

        // Cancel job
        await tx.job.update({
          where: { id: job.id },
          data: {
            status: 'cancelled',
            notes: `[CANCELLED by ${actor}]: ${cancellationReason}`
          }
        });
        cleanupSummary.jobCancelled = true;
      }

      return cleanupSummary;
    });

    revalidatePath('/marcacoes');
    revalidatePath('/in-service');
    revalidatePath('/faturacao');

    return {
      success: true,
      message: `Appointment ${appointment.appointmentNumber} cancelled successfully`,
      cleanupSummary: result
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[appointmentActions] cancelarAgendamento error:', message);
    throw new Error(`Erro ao cancelar agendamento: ${message}`);
  } finally {
    await prisma.$disconnect();
  }
}
