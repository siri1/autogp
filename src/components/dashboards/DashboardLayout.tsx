'use client';

import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import {
  BarChart3,
  TrendingUp,
  ShieldAlert,
  FileText,
  Bell,
  Calendar,
  Building2,
  Download,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { useFinancialDashboard, usePerformanceDashboard, useComplianceData } from '@/hooks/useFetchData';
import {
  RevenueTrendChart,
  PerformanceComparisonChart,
  CashFlowChart,
  UtilizationChart,
  ServiceRevenueChart,
  QualityGaugeChart
} from '@/components/charts/ChartsLibrary';
import {
  exportFinancialDashboard,
  exportPerformanceDashboard,
  exportComplianceDashboard
} from '@/lib/export-utils';

interface DashboardLayoutProps {
  children?: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [activeTab, setActiveTab] = useState('financial');
  const [dateRange, setDateRange] = useState('30days');
  const [selectedBranch, setSelectedBranch] = useState('all');

  return (
    <div className="space-y-6 p-6 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Dashboard Analytics
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Real-time business intelligence and performance metrics
          </p>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          {/* Date Range Selector */}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-500" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg bg-white dark:bg-slate-800 dark:border-slate-600 text-sm font-medium hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="7days">Last 7 days</option>
              <option value="30days">Last 30 days</option>
              <option value="90days">Last 90 days</option>
              <option value="1year">Last year</option>
              <option value="ytd">Year to date</option>
            </select>
          </div>

          {/* Branch Selector */}
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-gray-500" />
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg bg-white dark:bg-slate-800 dark:border-slate-600 text-sm font-medium hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Branches</option>
              <option value="main">Main Branch</option>
              <option value="branch2">Branch 2</option>
              <option value="branch3">Branch 3</option>
            </select>
          </div>
        </div>
      </div>

      {/* Dashboard Tabs */}
      <Card className="bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5 bg-gray-100 dark:bg-slate-700 p-1 m-4 rounded-lg">
            <TabsTrigger
              value="financial"
              className="flex items-center gap-2 text-sm"
            >
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Financial</span>
            </TabsTrigger>

            <TabsTrigger
              value="performance"
              className="flex items-center gap-2 text-sm"
            >
              <TrendingUp className="w-4 h-4" />
              <span className="hidden sm:inline">Performance</span>
            </TabsTrigger>

            <TabsTrigger
              value="compliance"
              className="flex items-center gap-2 text-sm"
            >
              <ShieldAlert className="w-4 h-4" />
              <span className="hidden sm:inline">Compliance</span>
            </TabsTrigger>

            <TabsTrigger
              value="reports"
              className="flex items-center gap-2 text-sm"
            >
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Reports</span>
            </TabsTrigger>

            <TabsTrigger
              value="notifications"
              className="flex items-center gap-2 text-sm"
            >
              <Bell className="w-4 h-4" />
              <span className="hidden sm:inline">Alerts</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab Contents */}
          <div className="p-6">
            <TabsContent
              value="financial"
              className="mt-0 space-y-6"
              key="financial"
            >
              <FinancialDashboardTab dateRange={dateRange} branch={selectedBranch} />
            </TabsContent>

            <TabsContent
              value="performance"
              className="mt-0 space-y-6"
              key="performance"
            >
              <PerformanceDashboardTab dateRange={dateRange} branch={selectedBranch} />
            </TabsContent>

            <TabsContent
              value="compliance"
              className="mt-0 space-y-6"
              key="compliance"
            >
              <ComplianceDashboardTab dateRange={dateRange} />
            </TabsContent>

            <TabsContent
              value="reports"
              className="mt-0 space-y-6"
              key="reports"
            >
              <ReportsTab />
            </TabsContent>

            <TabsContent
              value="notifications"
              className="mt-0 space-y-6"
              key="notifications"
            >
              <NotificationsTab />
            </TabsContent>
          </div>
        </Tabs>
      </Card>
    </div>
  );
}

/**
 * Financial Dashboard Tab Component
 */
function FinancialDashboardTab({
  dateRange,
  branch
}: {
  dateRange: string;
  branch: string;
}) {
  const branchId = branch !== 'all' ? parseInt(branch) : undefined;
  const days = dateRange === '7days' ? 7 : dateRange === '30days' ? 30 : dateRange === '90days' ? 90 : 365;

  const { kpi, profitability, aging, cashflow, isLoading, error, mutate } = useFinancialDashboard(branchId, days);

  const formatCurrency = (num?: number) => {
    if (!num) return '0 AOA';
    return `${Math.round(num).toLocaleString()} AOA`;
  };

  const handleRefresh = () => {
    mutate();
  };

  const handleExport = (format: 'json' | 'csv' | 'pdf') => {
    exportFinancialDashboard({ kpi, profitability, aging, cashflow }, format);
  };

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-700 p-6">
        <div className="flex gap-3">
          <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0" />
          <div>
            <h3 className="font-semibold text-red-900 dark:text-red-100">Failed to load financial data</h3>
            <button
              onClick={handleRefresh}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Buttons */}
      <div className="flex justify-end gap-2 flex-wrap">
        <button
          onClick={() => handleExport('json')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          JSON
        </button>
        <button
          onClick={() => handleExport('csv')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          CSV
        </button>
        <button
          onClick={() => handleExport('pdf')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          PDF
        </button>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI Cards */}
        <KPICard
          title="Total Revenue"
          value={formatCurrency(kpi?.totalRevenue)}

          icon="💰"
          loading={isLoading}
        />
        <KPICard
          title="Gross Profit"
          value={formatCurrency(kpi?.grossProfit)}

          icon="📈"
          loading={isLoading}
        />
        <KPICard
          title="Margin %"
          value={kpi ? `${kpi.grossMargin.toFixed(1)}%` : '-'}

          icon="📊"
          loading={isLoading}
        />
        <KPICard
          title="Collection Rate"
          value={kpi ? `${kpi.collectionRate.toFixed(1)}%` : '-'}

          icon="💵"
          loading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Service Revenue Chart */}
        <Card className="p-6 bg-white dark:bg-slate-800">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
            Revenue by Service Type
          </h3>
          <ServiceRevenueChart
            data={profitability?.map((p: any) => ({
              name: p.customerName || 'Unknown',
              value: p.totalRevenue
            })) || []}
            isLoading={isLoading}
          />
        </Card>

        {/* Cash Flow Chart */}
        <Card className="p-6 bg-white dark:bg-slate-800">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
            Cash Flow Summary
          </h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-gray-200 dark:border-slate-700">
              <span className="text-gray-600 dark:text-gray-400">Cash Inflow</span>
              <span className="font-semibold text-green-600 dark:text-green-400">
                {formatCurrency(cashflow?.cashInflow)}
              </span>
            </div>
            <div className="flex justify-between items-center pb-3 border-b border-gray-200 dark:border-slate-700">
              <span className="text-gray-600 dark:text-gray-400">Cash Outflow</span>
              <span className="font-semibold text-red-600 dark:text-red-400">
                {formatCurrency(cashflow?.cashOutflow)}
              </span>
            </div>
            <div className="flex justify-between items-center pt-2">
              <span className="text-gray-900 dark:text-white font-semibold">Net Flow</span>
              <span className="font-bold text-lg text-green-600 dark:text-green-400">
                {formatCurrency(cashflow?.netCashFlow)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Customers by Revenue */}
        <Card className="p-6 bg-white dark:bg-slate-800">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
            Top Customers
          </h3>
          <div className="space-y-3">
            {profitability?.length ? (
              profitability.slice(0, 5).map((p: any, i: number) => (
                <CustomerRow key={i} rank={String(i + 1)} name={p.customerName || 'Unknown'} revenue={formatCurrency(p.totalRevenue)} />
              ))
            ) : (
              <p className="text-gray-500">No invoiced customers in this period</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/**
 * Performance Dashboard Tab Component
 */
function PerformanceDashboardTab({
  dateRange,
  branch
}: {
  dateRange: string;
  branch: string;
}) {
  const branchId = branch !== 'all' ? parseInt(branch) : undefined;
  const days = dateRange === '7days' ? 7 : dateRange === '30days' ? 30 : dateRange === '90days' ? 90 : 365;

  const { dashboard, technicians, isLoading, error, mutate } = usePerformanceDashboard(branchId, days);

  const handleRefresh = () => {
    mutate();
  };

  const handleExport = (format: 'json' | 'csv' | 'pdf') => {
    exportPerformanceDashboard({ dashboard, technicians }, format);
  };

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-700 p-6">
        <div className="flex gap-3">
          <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0" />
          <div>
            <h3 className="font-semibold text-red-900 dark:text-red-100">Failed to load performance data</h3>
            <button
              onClick={handleRefresh}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Buttons */}
      <div className="flex justify-end gap-2 flex-wrap">
        <button
          onClick={() => handleExport('json')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          JSON
        </button>
        <button
          onClick={() => handleExport('csv')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          CSV
        </button>
        <button
          onClick={() => handleExport('pdf')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          PDF
        </button>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="On-Time Rate"
          value={dashboard ? `${dashboard.onTimeRate.toFixed(1)}%` : '-'}

          icon="✓"
          loading={isLoading}
        />
        <KPICard
          title="Avg Completion"
          value={dashboard ? `${dashboard.averageCompletionTime.toFixed(1)}h` : '-'}

          icon="⏱"
          loading={isLoading}
        />
        <KPICard
          title="Quality Score"
          value={dashboard ? `${dashboard.averageQualityScore.toFixed(1)}/100` : '-'}

          icon="⭐"
          loading={isLoading}
        />
        <KPICard
          title="Utilization"
          value={dashboard && technicians.length > 0 ? `${(technicians.reduce((s: number, t: any) => s + t.utilizationRate, 0) / technicians.length).toFixed(1)}%` : '-'}

          icon="📊"
          loading={isLoading}
        />
      </div>

      <div className="space-y-6">
        {/* Quality Chart */}
        <Card className="p-6 bg-white dark:bg-slate-800">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
            Quality Comparison
          </h3>
          <QualityGaugeChart
            data={technicians && technicians.length > 0
              ? technicians.map((tech: any) => ({
                  name: tech.name,
                  score: tech.qualityScore
                }))
              : []
            }
            isLoading={isLoading}
          />
        </Card>

        {/* Technician Leaderboard & Job Status */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6 bg-white dark:bg-slate-800">
            <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
              Technician Performance
            </h3>
            {technicians && technicians.length > 0 ? (
              <div className="space-y-3">
                {technicians.map((tech: any, idx: number) => (
                  <TechnicianRow
                    key={tech.id}
                    rank={(idx + 1).toString()}
                    name={tech.name}
                    score={tech.qualityScore}
                    jobs={tech.jobsCompleted}
                  />
                ))}
              </div>
            ) : isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-12 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <p className="text-gray-500">No technician data available</p>
            )}
          </Card>

          <Card className="p-6 bg-white dark:bg-slate-800">
            <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
              Job Status Summary
            </h3>
            {dashboard ? (
              <div className="space-y-3">
                <JobStatusRow
                  label="Completed"
                  count={dashboard.completedJobs}
                  color="green"
                  percent={dashboard.totalJobs ? (dashboard.completedJobs / dashboard.totalJobs) * 100 : 0}
                />
                <JobStatusRow
                  label="Not yet completed"
                  count={dashboard.totalJobs - dashboard.completedJobs}
                  color="blue"
                  percent={dashboard.totalJobs ? ((dashboard.totalJobs - dashboard.completedJobs) / dashboard.totalJobs) * 100 : 0}
                />
              </div>
            ) : isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <p className="text-gray-500">No job status data available</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/**
 * Compliance Dashboard Tab Component
 */
function ComplianceDashboardTab({ dateRange }: { dateRange: string }) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - (dateRange === '7days' ? 7 : dateRange === '30days' ? 30 : 90));
  const endDate = new Date();

  const { data: auditData, isLoading: auditLoading, error: auditError, mutate: auditMutate } = useComplianceData('audit', startDate, endDate);
  const { data: anomalyData, isLoading: anomalyLoading, error: anomalyError } = useComplianceData('anomalies', startDate, endDate);
  const { data: checklistData, isLoading: checklistLoading } = useComplianceData('checklist', startDate, endDate);

  const isLoading = auditLoading || anomalyLoading || checklistLoading;
  const error = auditError || anomalyError;

  const handleRefresh = () => {
    auditMutate();
  };

  const handleExport = (format: 'json' | 'csv' | 'pdf') => {
    const auditLogs: any[] = auditData?.criticalChanges ?? [];
    const anomalies: any[] = Object.values(anomalyData ?? {}).flat();
    exportComplianceDashboard(
      {
        changeCount: auditData?.totalChanges ?? 0,
        anomalyCount: anomalies.length,
        complianceScore: anomalies.length === 0 ? 100 : Math.max(0, 100 - (anomalies.length * 5)),
        changes: auditLogs
      },
      format
    );
  };

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-700 p-6">
        <div className="flex gap-3">
          <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0" />
          <div>
            <h3 className="font-semibold text-red-900 dark:text-red-100">Failed to load compliance data</h3>
            <button
              onClick={handleRefresh}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const auditLogs: any[] = auditData?.criticalChanges ?? [];
  const anomalies: any[] = Object.values(anomalyData ?? {}).flat();

  return (
    <div className="space-y-6">
      {/* Action Buttons */}
      <div className="flex justify-end gap-2 flex-wrap">
        <button
          onClick={() => handleExport('json')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          JSON
        </button>
        <button
          onClick={() => handleExport('csv')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          CSV
        </button>
        <button
          onClick={() => handleExport('pdf')}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 text-sm"
        >
          <Download className="w-4 h-4" />
          PDF
        </button>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KPICard
          title="Changes Tracked"
          value={(auditData?.totalChanges ?? 0).toLocaleString()}

          icon="📝"
          loading={isLoading}
        />
        <KPICard
          title="Anomalies Detected"
          value={anomalies.length.toString()}

          icon="⚠"
          loading={isLoading}
        />
        <KPICard
          title="Compliance Score"
          value={anomalies.length === 0 ? '100%' : `${Math.max(0, 100 - (anomalies.length * 5))}%`}

          icon="✓"
          loading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Changes */}
        <Card className="p-6 bg-white dark:bg-slate-800">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
            Critical Changes
          </h3>
          {auditLogs.length > 0 ? (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {auditLogs.slice(0, 5).map((log: any, idx: number) => (
                <ChangeLogRow
                  key={idx}
                  user={log.userId?.toString() || 'System'}
                  action={log.action || 'UPDATE'}
                  entity={`${log.entityType} #${log.entityId}`}
                  time={new Date(log.timestamp).toLocaleDateString()}
                />
              ))}
            </div>
          ) : isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <p className="text-gray-500">No critical changes</p>
          )}
        </Card>

        {/* Compliance Checklist */}
        <Card className="p-6 bg-white dark:bg-slate-800">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
            Compliance Status
          </h3>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-8 bg-gray-200 dark:bg-slate-700 rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <ComplianceCheckItem
                label="Audit Trail Complete"
                status={checklistData?.auditTrailComplete ? '✓' : '✗'}
                color={checklistData?.auditTrailComplete ? 'green' : 'red'}
              />
              <ComplianceCheckItem
                label="All Changes Tracked"
                status={checklistData?.allChangesTracked ? '✓' : '✗'}
                color={checklistData?.allChangesTracked ? 'green' : 'red'}
              />
              <ComplianceCheckItem
                label="No Data Loss"
                status={checklistData?.noDataLoss ? '✓' : '✗'}
                color={checklistData?.noDataLoss ? 'green' : 'red'}
              />
              <ComplianceCheckItem
                label="No Anomalies Detected"
                status={anomalies.length === 0 ? '✓' : '✗'}
                color={anomalies.length === 0 ? 'green' : 'red'}
              />
              <ComplianceCheckItem
                label="Compliance Score"
                status={anomalies.length === 0 ? '100%' : `${Math.max(0, 100 - (anomalies.length * 5))}%`}
                color={anomalies.length === 0 ? 'green' : 'amber'}
              />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/**
 * Reports Tab Component
 */
function ReportsTab() {
  return (
    <div className="space-y-6">
      <Card className="p-6 bg-white dark:bg-slate-800">
        <h3 className="text-lg font-semibold mb-6 text-gray-900 dark:text-white">
          Generate Reports
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <ReportCard
            title="Financial Statement"
            description="P&L, Income, Cash Flow"
            icon="📊"
          />
          <ReportCard
            title="Customer Profitability"
            description="Revenue, Margins, Trends"
            icon="💰"
          />
          <ReportCard
            title="Performance Report"
            description="Technician Metrics, Quality"
            icon="📈"
          />
          <ReportCard
            title="Compliance Report"
            description="Audit Trail, Changes"
            icon="📋"
          />
          <ReportCard
            title="Tax Report"
            description="Revenue, Deductions"
            icon="🧾"
          />
          <ReportCard
            title="Custom Report"
            description="Build Your Own"
            icon="🔧"
          />
        </div>
      </Card>
    </div>
  );
}

/**
 * Notifications Tab Component
 */
function NotificationsTab() {
  return (
    <div className="space-y-6">
      <Card className="p-6 bg-white dark:bg-slate-800">
        <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
          Active Notifications
        </h3>
        <div className="space-y-3 max-h-96 overflow-y-auto">
          <NotificationItem
            type="warning"
            title="Invoice #INV-005 Overdue"
            message="Past due by 3 days - 4,560 AOA"
            time="2 hours ago"
          />
          <NotificationItem
            type="info"
            title="Job #JOB-025 Completed"
            message="Ready for invoice generation"
            time="4 hours ago"
          />
          <NotificationItem
            type="success"
            title="Payment Received"
            message="Invoice #INV-001 - 12,450 AOA"
            time="1 day ago"
          />
        </div>
      </Card>
    </div>
  );
}

// ============================================================================
// Helper Components
// ============================================================================

function KPICard({
  title,
  value,
  change,
  trend,
  icon,
  loading = false
}: {
  title: string;
  value: string;
  change?: string;
  trend?: 'up' | 'down' | 'warning';
  icon: string;
  loading?: boolean;
}) {
  const trendColor =
    trend === 'up' ? 'text-green-600 dark:text-green-400' :
    trend === 'down' ? 'text-red-600 dark:text-red-400' :
    'text-amber-600 dark:text-amber-400';

  return (
    <Card className="p-4 bg-white dark:bg-slate-800 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-gray-600 dark:text-gray-400">{title}</p>
          {loading ? (
            <div className="h-8 bg-gray-200 dark:bg-slate-700 rounded mt-2 animate-pulse" />
          ) : (
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">
              {value}
            </p>
          )}
          {change && <p className={`text-sm font-medium mt-2 ${trendColor}`}>{change}</p>}
        </div>
        <span className="text-2xl">{icon}</span>
      </div>
    </Card>
  );
}

function ServiceTypeRow({
  label,
  value,
  percent
}: {
  label: string;
  value: string;
  percent: number;
}) {
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </span>
        <span className="text-sm font-semibold text-gray-900 dark:text-white">
          {value}
        </span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2">
        <div
          className="bg-blue-600 h-2 rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function InvoiceStatus({
  label,
  count,
  amount,
  color
}: {
  label: string;
  count: number;
  amount: string;
  color: 'green' | 'amber' | 'red';
}) {
  const colorClass =
    color === 'green'
      ? 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20'
      : color === 'amber'
        ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20'
        : 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20';

  return (
    <div className={`p-3 rounded-lg ${colorClass}`}>
      <div className="flex justify-between">
        <span className="font-medium">{label}</span>
        <span className="font-semibold">{count}</span>
      </div>
      <p className="text-sm mt-1">{amount}</p>
    </div>
  );
}

function CustomerRow({
  rank,
  name,
  revenue
}: {
  rank: string;
  name: string;
  revenue: string;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-3">
        <span className="text-lg font-bold text-gray-400">{rank}</span>
        <span className="text-sm font-medium text-gray-900 dark:text-white">
          {name}
        </span>
      </div>
      <span className="font-semibold text-gray-900 dark:text-white">
        {revenue}
      </span>
    </div>
  );
}

function TechnicianRow({
  rank,
  name,
  score,
  jobs
}: {
  rank: string;
  name: string;
  score: number;
  jobs: number;
}) {
  const scoreColor =
    score >= 90
      ? 'text-green-600 dark:text-green-400'
      : score >= 80
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-amber-600 dark:text-amber-400';

  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-3">
        <span className="text-lg font-bold text-gray-400">{rank}</span>
        <div>
          <p className="text-sm font-medium text-gray-900 dark:text-white">
            {name}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {jobs} jobs completed
          </p>
        </div>
      </div>
      <span className={`font-bold text-lg ${scoreColor}`}>{score.toFixed(1)}</span>
    </div>
  );
}

function JobStatusRow({
  label,
  count,
  color,
  percent
}: {
  label: string;
  count: number;
  color: 'green' | 'blue' | 'amber' | 'red';
  percent: number;
}) {
  const colorClass =
    color === 'green'
      ? 'bg-green-500'
      : color === 'blue'
        ? 'bg-blue-500'
        : color === 'amber'
          ? 'bg-amber-500'
          : 'bg-red-500';

  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </span>
        <span className="text-sm font-semibold text-gray-900 dark:text-white">
          {count}
        </span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2">
        <div className={`${colorClass} h-2 rounded-full`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function ChangeLogRow({
  user,
  action,
  entity,
  time
}: {
  user: string;
  action: string;
  entity: string;
  time: string;
}) {
  const actionColor =
    action === 'CREATE'
      ? 'text-green-600 dark:text-green-400'
      : action === 'UPDATE'
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-red-600 dark:text-red-400';

  return (
    <div className="py-2 border-b border-gray-200 dark:border-slate-700 last:border-b-0">
      <div className="flex justify-between">
        <div>
          <p className="text-sm text-gray-900 dark:text-white">
            <span className="font-semibold">{user}</span> <span className={actionColor}>{action}</span>{' '}
            {entity}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{time}</p>
        </div>
      </div>
    </div>
  );
}

function ComplianceCheckItem({
  label,
  status,
  color
}: {
  label: string;
  status: string;
  color: 'green' | 'red' | 'amber';
}) {
  const colorClass =
    color === 'green'
      ? 'text-green-600 dark:text-green-400'
      : color === 'red'
        ? 'text-red-600 dark:text-red-400'
        : 'text-amber-600 dark:text-amber-400';

  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
      <span className={`font-bold ${colorClass}`}>
        {status}
      </span>
    </div>
  );
}

function ReportCard({
  title,
  description,
  icon
}: {
  title: string;
  description: string;
  icon: string;
}) {
  return (
    <Card className="p-4 bg-white dark:bg-slate-800 hover:shadow-lg transition-shadow cursor-pointer">
      <div className="text-center">
        <p className="text-3xl mb-2">{icon}</p>
        <h4 className="font-semibold text-gray-900 dark:text-white">{title}</h4>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {description}
        </p>
        <button className="mt-3 px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors">
          Generate
        </button>
      </div>
    </Card>
  );
}

function NotificationItem({
  type,
  title,
  message,
  time
}: {
  type: 'warning' | 'info' | 'success';
  title: string;
  message: string;
  time: string;
}) {
  const bgColor =
    type === 'warning'
      ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700'
      : type === 'info'
        ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700'
        : 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700';

  const textColor =
    type === 'warning'
      ? 'text-amber-900 dark:text-amber-100'
      : type === 'info'
        ? 'text-blue-900 dark:text-blue-100'
        : 'text-green-900 dark:text-green-100';

  return (
    <div className={`p-4 border rounded-lg ${bgColor} ${textColor}`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="font-semibold text-sm">{title}</p>
          <p className="text-xs mt-1 opacity-90">{message}</p>
        </div>
        <p className="text-xs opacity-70">{time}</p>
      </div>
    </div>
  );
}
