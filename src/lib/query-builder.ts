import { BranchContext } from '@/middleware/branch-aware';

/**
 * Type-safe query builder for normalized schema
 * Automatically includes related entities to replace denormalized fields
 */

/**
 * Build Appointment query with all denormalized field replacements
 * Includes: customer, vehicle, technician, advisor, receiver
 */
export function buildAppointmentQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      customer: {
        select: { id: true, name: true, email: true, phone: true }
      },
      vehicle: {
        select: { id: true, make: true, model: true, year: true, plate: true }
      },
      assignedTechnician: {
        select: { id: true, name: true, email: true }
      },
      serviceAdvisor: {
        select: { id: true, name: true, email: true }
      },
      branch: {
        select: { id: true, code: true, name: true }
      }
    }
  };

  if (branchContext?.branchId) {
    return {
      ...query,
      where: { branchId: branchContext.branchId }
    };
  }

  return query;
}

/**
 * Build Job query with all denormalized field replacements
 * Includes: customer, technician, advisor, branch, invoice
 */
export function buildJobQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      customer: {
        select: { id: true, name: true, email: true, status: true }
      },
      assignedTechnician: {
        select: { id: true, name: true, email: true }
      },
      serviceAdvisor: {
        select: { id: true, name: true, email: true }
      },
      branch: {
        select: { id: true, code: true, name: true }
      },
      invoice: {
        select: { id: true, invoiceNumber: true, status: true }
      },
      clockingEntries: {
        select: { id: true, startTime: true, endTime: true, mechanicId: true }
      }
    }
  };

  if (branchContext?.branchId) {
    return {
      ...query,
      where: { branchId: branchContext.branchId }
    };
  }

  return query;
}

/**
 * Build Invoice query with all denormalized field replacements
 * Includes: customer, job, branch
 */
export function buildInvoiceQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      customer: {
        select: { id: true, name: true, email: true, status: true }
      },
      job: {
        select: {
          id: true,
          jobNumber: true,
          status: true,
          customer: {
            select: { id: true, name: true }
          }
        }
      },
      branch: {
        select: { id: true, code: true, name: true }
      },
      payments: {
        select: { id: true, amount: true, paymentDate: true, method: true }
      }
    }
  };

  if (branchContext?.branchId) {
    return {
      ...query,
      where: { branchId: branchContext.branchId }
    };
  }

  return query;
}

/**
 * Build Quotation query with normalized relationships
 * Includes: customer, appointment (for vehicle), branch
 */
export function buildQuotationQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      appointment: {
        select: {
          id: true,
          appointmentNumber: true,
          vehicle: {
            select: { id: true, make: true, model: true, plate: true }
          },
          customer: {
            select: { id: true, name: true, email: true, phone: true }
          }
        }
      }
    }
  };

  // Note: Quotation may need branchId added to schema for filtering
  // For now, filter through appointment.branchId if needed

  return query;
}

/**
 * Build Part query with supplier relationship
 * Includes: supplier
 */
export function buildPartQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          rating: true,
          totalPurchases: true
        }
      },
      branch: {
        select: { id: true, code: true, name: true }
      }
    }
  };

  if (branchContext?.branchId) {
    return {
      ...query,
      where: { branchId: branchContext.branchId }
    };
  }

  return query;
}

/**
 * Build VehicleInspection query with related entities
 * Includes: customer, vehicle
 */
export function buildVehicleInspectionQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      customer: {
        select: { id: true, name: true, email: true, phone: true }
      },
      vehicle: {
        select: { id: true, make: true, model: true, year: true, plate: true }
      }
    }
  };

  return query;
}

/**
 * Build Payment query with related invoices and jobs
 */
export function buildPaymentQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          customerId: true,
          customer: {
            select: { id: true, name: true }
          }
        }
      },
      branch: {
        select: { id: true, code: true, name: true }
      }
    }
  };

  if (branchContext?.branchId) {
    return {
      ...query,
      where: { branchId: branchContext.branchId }
    };
  }

  return query;
}

/**
 * Build ClockEntry query with job and mechanic
 */
export function buildClockEntryQuery(branchContext?: BranchContext) {
  const query: any = {
    include: {
      mechanic: {
        select: { id: true, name: true, email: true }
      },
      job: {
        select: {
          id: true,
          jobNumber: true,
          customer: {
            select: { id: true, name: true }
          }
        }
      },
      vehicle: {
        select: { id: true, plate: true, make: true, model: true }
      }
    }
  };

  return query;
}

/**
 * Transform denormalized response to normalized API response
 * Maps related entity data into flattened structure for backward compatibility
 */
export function transformToNormalizedResponse(data: any, entityType: string): any {
  if (!data) return null;

  switch (entityType) {
    case 'appointment':
      return {
        ...data,
        // Keep foreign keys, but remove original denormalized fields
        customerName: data.customer?.name,
        customerPhone: data.customer?.phone,
        vehicleMake: data.vehicle?.make,
        vehicleModel: data.vehicle?.model,
        assignedTechnicianName: data.assignedTechnician?.name,
        serviceAdvisorName: data.serviceAdvisor?.name
      };

    case 'job':
      return {
        ...data,
        customerName: data.customer?.name,
        vehicleMake: data.vehicle?.make,
        vehicleModel: data.vehicle?.model,
        assignedTechnicianName: data.assignedTechnician?.name,
        serviceAdvisorName: data.serviceAdvisor?.name
      };

    case 'invoice':
      return {
        ...data,
        customerName: data.customer?.name,
        jobNumber: data.job?.jobNumber
      };

    case 'part':
      return {
        ...data,
        supplierName: data.supplier?.name
      };

    default:
      return data;
  }
}
