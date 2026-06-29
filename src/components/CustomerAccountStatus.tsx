'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface CustomerAccountStatus {
  account: {
    creditLimit: number;
    accountStatus: string;
    totalOutstanding: number;
    usedCredit: number;
    availableCredit: number;
  };
}

interface CustomerAccountStatusProps {
  customerId: number;
}

const fmtAOA = (value: number) => {
  try {
    return value.toLocaleString('pt-AO', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
};

export default function CustomerAccountStatus({ customerId }: CustomerAccountStatusProps) {
  const [status, setStatus] = useState<CustomerAccountStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        setLoading(true);
        const response = await fetch(`/api/customers/${customerId}/account`);
        if (response.ok) {
          const data = await response.json();
          setStatus(data);
        }
      } catch (err) {
        console.warn('Could not fetch account status:', err);
        // Fail silently if database is not available
      } finally {
        setLoading(false);
      }
    };

    if (customerId) {
      fetchStatus();
    }
  }, [customerId]);

  if (loading || !status) {
    return null;
  }

  const { account } = status;
  if (!account) {
    return null;
  }

  const isSuspended = account.accountStatus === 'suspended';
  const isOverdue = account.accountStatus === 'overdue';

  if (isSuspended) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="p-3 flex gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-red-900">Account Suspended</p>
            <p className="text-red-800 text-xs mt-1">
              Credit limit exceeded. Outstanding: <span className="font-mono">AOA {fmtAOA(account.totalOutstanding)}</span>
            </p>
            <p className="text-red-700 text-xs mt-0.5">
              Please resolve outstanding balance before creating new jobs.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isOverdue) {
    return (
      <Card className="border-amber-200 bg-amber-50">
        <CardContent className="p-3 flex gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-900">Overdue Invoices</p>
            <p className="text-amber-800 text-xs mt-1">
              Outstanding: <span className="font-mono">AOA {fmtAOA(account.totalOutstanding)}</span>
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (account.accountStatus === 'current') {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardContent className="p-3 flex gap-3">
          <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-green-900">Account Current</p>
            <p className="text-green-800 text-xs mt-1">
              Available credit: <span className="font-mono">AOA {fmtAOA(account.availableCredit)}</span>
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
}
