export enum Role {
  ADMIN = 'ADMIN',
  SERVICE_ADVISOR = 'SERVICE_ADVISOR',
  TECHNICIAN = 'TECHNICIAN',
  RECEPTIONIST = 'RECEPTIONIST',
  CASHIER = 'CASHIER',
  PARTS_CONTROLLER = 'PARTS_CONTROLLER',
}

export type Resource =
  | 'appointments'
  | 'jobs'
  | 'parts-quotes'
  | 'invoices'
  | 'parts'
  | 'quotations'
  | 'customers'
  | 'vehicles'
  | 'payments'
  | 'clocking'
  | 'users'
  | 'accounting'
  | 'audit'
  | 'maintenance-packs'
  | 'inspections'
  | 'suppliers'
  | 'stock-movements'
  | 'crm-customers'
  | 'completed-jobs'
  | 'vehicles-in-service'
  | 'seed'
  | 'health';

export type Action = 'create' | 'read' | 'update' | 'delete' | 'approve';

export const PERMISSIONS: Record<Resource, Record<Action, Role[]>> = {
  appointments: {
    create: [Role.SERVICE_ADVISOR, Role.RECEPTIONIST, Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.RECEPTIONIST, Role.ADMIN],
    update: [Role.SERVICE_ADVISOR, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.SERVICE_ADVISOR, Role.ADMIN],
  },
  jobs: {
    create: [Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.ADMIN],
    update: [Role.TECHNICIAN, Role.SERVICE_ADVISOR, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.SERVICE_ADVISOR, Role.ADMIN],
  },
  invoices: {
    create: [Role.SERVICE_ADVISOR, Role.CASHIER, Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.CASHIER, Role.ADMIN],
    update: [Role.CASHIER, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.CASHIER, Role.ADMIN],
  },
  parts: {
    create: [Role.PARTS_CONTROLLER, Role.ADMIN],
    read: [Role.TECHNICIAN, Role.PARTS_CONTROLLER, Role.ADMIN, Role.SERVICE_ADVISOR],
    update: [Role.PARTS_CONTROLLER, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.PARTS_CONTROLLER, Role.ADMIN],
  },
  quotations: {
    create: [Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [Role.SERVICE_ADVISOR, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.SERVICE_ADVISOR, Role.ADMIN],
  },
  customers: {
    create: [Role.RECEPTIONIST, Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.RECEPTIONIST, Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.ADMIN],
    update: [Role.RECEPTIONIST, Role.SERVICE_ADVISOR, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  vehicles: {
    create: [Role.RECEPTIONIST, Role.ADMIN],
    read: [Role.RECEPTIONIST, Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.ADMIN],
    update: [Role.RECEPTIONIST, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  payments: {
    create: [Role.CASHIER, Role.ADMIN],
    read: [Role.CASHIER, Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [Role.CASHIER, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.CASHIER, Role.ADMIN],
  },
  clocking: {
    create: [Role.TECHNICIAN, Role.ADMIN],
    read: [Role.TECHNICIAN, Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [Role.TECHNICIAN, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.SERVICE_ADVISOR, Role.ADMIN],
  },
  users: {
    create: [Role.ADMIN],
    read: [Role.ADMIN],
    update: [Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  accounting: {
    create: [Role.CASHIER, Role.ADMIN],
    read: [Role.CASHIER, Role.ADMIN],
    update: [Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  audit: {
    create: [Role.ADMIN],
    read: [Role.ADMIN],
    update: [],
    delete: [],
    approve: [],
  },
  'maintenance-packs': {
    create: [Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.ADMIN],
    update: [Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  inspections: {
    create: [Role.TECHNICIAN, Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.TECHNICIAN, Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [Role.TECHNICIAN, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.SERVICE_ADVISOR, Role.ADMIN],
  },
  suppliers: {
    create: [Role.PARTS_CONTROLLER, Role.ADMIN],
    read: [Role.PARTS_CONTROLLER, Role.ADMIN],
    update: [Role.PARTS_CONTROLLER, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  'stock-movements': {
    create: [Role.PARTS_CONTROLLER, Role.ADMIN],
    read: [Role.PARTS_CONTROLLER, Role.ADMIN],
    update: [Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  'crm-customers': {
    create: [Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [Role.SERVICE_ADVISOR, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  'completed-jobs': {
    create: [],
    read: [Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [],
    delete: [],
    approve: [],
  },
  'vehicles-in-service': {
    create: [Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.ADMIN],
    update: [Role.TECHNICIAN, Role.SERVICE_ADVISOR, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.ADMIN],
  },
  seed: {
    create: [Role.ADMIN],
    read: [Role.ADMIN],
    update: [],
    delete: [],
    approve: [],
  },
  health: {
    create: [],
    read: [Role.ADMIN, Role.SERVICE_ADVISOR, Role.TECHNICIAN, Role.RECEPTIONIST, Role.CASHIER, Role.PARTS_CONTROLLER],
    update: [],
    delete: [],
    approve: [],
  },
  'parts-quotes': {
    create: [Role.PARTS_CONTROLLER, Role.SERVICE_ADVISOR, Role.ADMIN],
    read: [Role.PARTS_CONTROLLER, Role.SERVICE_ADVISOR, Role.ADMIN],
    update: [Role.PARTS_CONTROLLER, Role.ADMIN],
    delete: [Role.ADMIN],
    approve: [Role.PARTS_CONTROLLER, Role.ADMIN],
  },
};

export function checkPermission(
  userRole: Role,
  resource: Resource,
  action: Action
): boolean {
  const resourcePerms = PERMISSIONS[resource];
  if (!resourcePerms) {
    return true; // Unknown resource, allow (for new endpoints)
  }

  const actionPerms = resourcePerms[action];
  if (!actionPerms) {
    return true; // Unknown action, allow
  }

  return actionPerms.includes(userRole);
}

export function getAllowedResources(userRole: Role): Resource[] {
  const allowed: Resource[] = [];

  for (const resource in PERMISSIONS) {
    for (const action in PERMISSIONS[resource as Resource]) {
      if (
        PERMISSIONS[resource as Resource][action as Action].includes(userRole)
      ) {
        allowed.push(resource as Resource);
        break;
      }
    }
  }

  return allowed;
}
