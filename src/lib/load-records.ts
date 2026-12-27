/**
 * Client-side loaders for the paginated list APIs.
 *
 * Those routes answer with `{ success, data, meta }`, one page at a time.
 * The screens need a plain array holding every record.
 */

export async function fetchAllRecords<T = any>(url: string): Promise<T[]> {
  const records: T[] = [];

  for (let page = 1; ; page++) {
    const response = await fetch(`${url}?page=${page}&pageSize=100`);
    if (!response.ok) {
      throw new Error(`Failed to load ${url} (${response.status})`);
    }

    const body = await response.json();
    if (Array.isArray(body)) return body;

    records.push(...(body.data ?? []));
    if (!body.meta?.hasMore) return records;
  }
}

/** Appointments with `date` as YYYY-MM-DD, the format the screens compare against. */
export async function loadAppointments<T = any>(): Promise<T[]> {
  const rows = await fetchAllRecords<any>('/api/appointments');
  return rows.map(row => ({ ...row, date: String(row.date).slice(0, 10) }));
}

/** Jobs with money fields as numbers (Prisma Decimal values arrive as strings). */
export async function loadJobs<T = any>(): Promise<T[]> {
  const rows = await fetchAllRecords<any>('/api/jobs');
  return rows.map(row => ({
    ...row,
    subtotal: Number(row.subtotal),
    vatAmount: Number(row.vatAmount),
    total: Number(row.total),
  }));
}
