import useSWR, { SWRConfiguration } from 'swr';
import axios from 'axios';

/**
 * Base fetcher for SWR
 */
const fetcher = async (url: string) => {
  try {
    const res = await axios.get(url);
    // The APIs wrap results as { success, data }
    return res.data?.success && 'data' in res.data ? res.data.data : res.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      throw error.response.data;
    }
    throw error;
  }
};

/**
 * Generic hook for fetching data with SWR
 */
export function useFetchData<T = any>(
  endpoint: string | null,
  options: SWRConfiguration = {}
) {
  const defaultOptions: SWRConfiguration = {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    dedupingInterval: 30000, // 30 seconds
    focusThrottleInterval: 30000,
    ...options,
  };

  const { data, error, isLoading, mutate } = useSWR<T>(
    endpoint ? `/api${endpoint}` : null,
    fetcher,
    defaultOptions
  );

  return {
    data,
    error,
    isLoading,
    mutate,
    isError: !!error,
  };
}

/**
 * Hook for financial data
 */
export function useFinancialData(
  reportType: 'kpi' | 'income' | 'profitability' | 'aging' | 'cashflow' = 'kpi',
  branchId?: number,
  days: number = 30
) {
  const params = new URLSearchParams();
  params.append('report', reportType);
  params.append('days', days.toString());
  if (branchId) params.append('branchId', branchId.toString());

  return useFetchData(`/reports/financial?${params.toString()}`, {
    refreshInterval: 30000, // Refresh every 30 seconds
  });
}

/**
 * Hook for performance metrics
 */
export function usePerformanceMetrics(
  metricType: 'dashboard' | 'technician' | 'job' = 'dashboard',
  branchId?: number,
  days: number = 30,
  technicianId?: number,
  jobId?: number
) {
  const params = new URLSearchParams();
  params.append('metric', metricType);
  params.append('days', days.toString());
  if (branchId) params.append('branchId', branchId.toString());
  if (technicianId) params.append('technicianId', technicianId.toString());
  if (jobId) params.append('jobId', jobId.toString());

  return useFetchData(`/metrics/performance?${params.toString()}`, {
    refreshInterval: 30000,
  });
}

/**
 * Hook for compliance data
 */
export function useComplianceData(
  reportType: 'audit' | 'anomalies' | 'checklist' | 'useractions' | 'entityhistory' = 'audit',
  startDate?: Date,
  endDate?: Date,
  userId?: number,
  entityType?: string,
  entityId?: number
) {
  const params = new URLSearchParams();
  params.append('report', reportType);
  if (startDate) params.append('startDate', startDate.toISOString());
  if (endDate) params.append('endDate', endDate.toISOString());
  if (userId) params.append('userId', userId.toString());
  if (entityType) params.append('entityType', entityType);
  if (entityId) params.append('entityId', entityId.toString());

  return useFetchData(`/reports/compliance?${params.toString()}`, {
    refreshInterval: 60000, // Refresh every 60 seconds (less frequent for compliance)
  });
}

/**
 * Hook for multiple financial metrics at once
 */
export function useFinancialDashboard(branchId?: number, days: number = 30) {
  const kpiResponse = useFinancialData('kpi', branchId, days);
  const profitabilityResponse = useFinancialData('profitability', branchId, days);
  const agingResponse = useFinancialData('aging', branchId, days);
  const cashflowResponse = useFinancialData('cashflow', branchId, days);

  const isLoading =
    kpiResponse.isLoading ||
    profitabilityResponse.isLoading ||
    agingResponse.isLoading ||
    cashflowResponse.isLoading;

  const isError =
    kpiResponse.isError ||
    profitabilityResponse.isError ||
    agingResponse.isError ||
    cashflowResponse.isError;

  const error =
    kpiResponse.error ||
    profitabilityResponse.error ||
    agingResponse.error ||
    cashflowResponse.error;

  return {
    kpi: kpiResponse.data,
    profitability: profitabilityResponse.data,
    aging: agingResponse.data,
    cashflow: cashflowResponse.data,
    isLoading,
    isError,
    error,
    mutate: () => {
      kpiResponse.mutate();
      profitabilityResponse.mutate();
      agingResponse.mutate();
      cashflowResponse.mutate();
    },
  };
}

/**
 * Hook for performance dashboard
 */
export function usePerformanceDashboard(branchId?: number, days: number = 30) {
  const dashboardResponse = usePerformanceMetrics('dashboard', branchId, days);
  const allTechniciansResponse = usePerformanceMetrics('technician', branchId, days);

  const isLoading = dashboardResponse.isLoading || allTechniciansResponse.isLoading;
  const isError = dashboardResponse.isError || allTechniciansResponse.isError;
  const error = dashboardResponse.error || allTechniciansResponse.error;

  return {
    dashboard: dashboardResponse.data,
    technicians: allTechniciansResponse.data,
    isLoading,
    isError,
    error,
    mutate: () => {
      dashboardResponse.mutate();
      allTechniciansResponse.mutate();
    },
  };
}

/**
 * Hook for refreshing all data
 */
export function useRefreshAllData() {
  const financialDashboard = useFinancialDashboard();
  const performanceDashboard = usePerformanceDashboard();
  const compliance = useComplianceData();

  return () => {
    financialDashboard.mutate();
    performanceDashboard.mutate();
    compliance.mutate();
  };
}
