'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AccountingTransaction, Invoice, VendorBill } from '@/lib/chart-of-accounts';

export type LedgerTransaction = AccountingTransaction & { closing: boolean };
export type BillRow = VendorBill & { source: 'purchase' | 'expense' };
export interface CustomerProfile {
  id: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  creditLimit: number;
  accountOpenDate: string;
}
export interface AccountingData {
  transactions: LedgerTransaction[];
  invoices: Invoice[];
  bills: BillRow[];
  customers: CustomerProfile[];
  closedPeriods: string[];
  opening: { accounts: { code: string; name: string; amount: number }[]; stockValue: number };
}

/** Returns null on success, otherwise the reason it was refused. */
export type AccountingAct = (action: string, body: object) => Promise<string | null>;

const EMPTY: AccountingData = { transactions: [], invoices: [], bills: [], customers: [], closedPeriods: [], opening: { accounts: [], stockValue: 0 } };

export function useAccounting() {
  const [data, setData] = useState<AccountingData>(EMPTY);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const response = await fetch('/api/autoline?view=accounting');
    const body = await response.json().catch(() => ({}));
    if (!response.ok) return setError(body.error || `Could not load the ledger (${response.status})`);
    setError('');
    setData(body);
  }, []);
  useEffect(() => { load(); }, [load]);

  const act: AccountingAct = useCallback(async (action, body) => {
    const response = await fetch('/api/autoline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...body }),
    });
    const result = await response.json().catch(() => ({}));
    await load();
    return response.ok ? null : result.error || `Failed (${response.status})`;
  }, [load]);

  return { data, error, act, reload: load };
}
