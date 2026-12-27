/**
 * Saving helpers for the list screens. The browser sends whole lists, so saves
 * update or insert by a stable key and never wipe the table first.
 */

/** Keep only the listed fields that are present. */
export function pick<T extends string>(source: any, fields: readonly T[]): any {
  const out: any = {};
  for (const field of fields) if (source?.[field] !== undefined) out[field] = source[field];
  return out;
}

/** After inserting explicit ids, move the table's id sequence past them. */
export async function resetSequence(prisma: any, table: 'Customer' | 'CRMCustomer') {
  await prisma.$executeRawUnsafe(
    `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), GREATEST((SELECT MAX(id) FROM "${table}"), 1))`
  );
}

/**
 * The screens pick customers from CRMCustomer while appointments, jobs and
 * invoices link to Customer. Both use the same id, so a link always means the
 * same person.
 */
export async function mirrorCustomer(prisma: any, crm: any) {
  const name = `${crm.firstName ?? ''} ${crm.lastName ?? ''}`.trim() || 'Unknown';
  const clash = await prisma.customer.findFirst({ where: { email: crm.email, NOT: { id: crm.id } } });
  const email = clash ? `crm${crm.id}.${crm.email}` : crm.email;
  await prisma.customer.upsert({
    where: { id: crm.id },
    create: { id: crm.id, name, email },
    update: { name, email },
  });
}
