/**
 * Test fixtures for dashboard testing
 * Contains realistic sample data without denormalized fields
 */

/**
 * Sample Financial Data
 */
export const financialFixtures = {
  kpi: {
    totalRevenue: 125450,
    totalCosts: 78230,
    grossProfit: 47220,
    grossMargin: 37.65,
    outstandingInvoices: 45000,
    paidInvoices: 80450,
    collectionRate: 64.15,
    averageInvoiceValue: 4050,
    invoicesCount: 31
  },

  profitability: [
    {
      customerId: 1,
      customerName: 'João Silva',
      totalRevenue: 12450,
      totalCosts: 7200,
      profit: 5250,
      marginPercent: 42.1
    },
    {
      customerId: 2,
      customerName: 'Maria Santos',
      totalRevenue: 9320,
      totalCosts: 6100,
      profit: 3220,
      marginPercent: 34.5
    },
    {
      customerId: 3,
      customerName: 'Ana Rodrigues',
      totalRevenue: 8760,
      totalCosts: 5400,
      profit: 3360,
      marginPercent: 38.4
    },
    {
      customerId: 4,
      customerName: 'Carlos Mendes',
      totalRevenue: 6890,
      totalCosts: 4200,
      profit: 2690,
      marginPercent: 39.0
    },
    {
      customerId: 5,
      customerName: 'Pedro Ferreira',
      totalRevenue: 5430,
      totalCosts: 3330,
      profit: 2100,
      marginPercent: 38.7
    }
  ],

  aging: [
    {
      dayRange: '0-30',
      invoiceCount: 12,
      amount: 32450,
      percentage: 40.5
    },
    {
      dayRange: '31-60',
      invoiceCount: 8,
      amount: 18230,
      percentage: 22.7
    },
    {
      dayRange: '61-90',
      invoiceCount: 5,
      amount: 12300,
      percentage: 15.3
    },
    {
      dayRange: '90+',
      invoiceCount: 6,
      amount: 16470,
      percentage: 20.5
    }
  ],

  cashflow: {
    cashInflow: 80450,
    cashOutflow: 65230,
    netCashFlow: 15220,
    period: 'monthly'
  }
};

/**
 * Sample Performance Data
 */
export const performanceFixtures = {
  dashboard: {
    period: {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      end: new Date()
    },
    totalJobs: 87,
    completedJobs: 72,
    inProgressJobs: 11,
    pendingJobs: 4,
    onTimeRate: 92.5,
    averageCompletionTime: 6.2,
    averageQualityScore: 87.3,
    slaMissedCount: 3
  },

  technicians: [
    {
      id: 1,
      name: 'João Silva',
      jobsCompleted: 28,
      efficiency: 94.2,
      qualityScore: 94.5,
      utilizationRate: 87.5,
      onTimeRate: 97.0,
      firstTimeFixRate: 96.4
    },
    {
      id: 2,
      name: 'Maria Santos',
      jobsCompleted: 26,
      efficiency: 91.8,
      qualityScore: 91.2,
      utilizationRate: 85.2,
      onTimeRate: 95.0,
      firstTimeFixRate: 92.3
    },
    {
      id: 3,
      name: 'Carlos Mendes',
      jobsCompleted: 24,
      efficiency: 89.5,
      qualityScore: 88.7,
      utilizationRate: 82.1,
      onTimeRate: 92.0,
      firstTimeFixRate: 89.1
    },
    {
      id: 4,
      name: 'Pedro Costa',
      jobsCompleted: 18,
      efficiency: 85.3,
      qualityScore: 85.3,
      utilizationRate: 78.5,
      onTimeRate: 88.0,
      firstTimeFixRate: 85.7
    },
    {
      id: 5,
      name: 'Ana Martins',
      jobsCompleted: 16,
      efficiency: 82.1,
      qualityScore: 82.1,
      utilizationRate: 75.3,
      onTimeRate: 84.0,
      firstTimeFixRate: 81.2
    }
  ]
};

/**
 * Sample Compliance Data
 */
export const complianceFixtures = {
  audit: [
    {
      id: 1,
      userId: 1,
      action: 'CREATE',
      entityType: 'Invoice',
      entityId: 101,
      timestamp: new Date(Date.now() - 2 * 60 * 1000),
      details: 'Invoice INV-2024-001 created'
    },
    {
      id: 2,
      userId: 2,
      action: 'UPDATE',
      entityType: 'Job',
      entityId: 25,
      timestamp: new Date(Date.now() - 15 * 60 * 1000),
      details: 'Job status updated to COMPLETED'
    },
    {
      id: 3,
      userId: 3,
      action: 'CREATE',
      entityType: 'Job',
      entityId: 26,
      timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000),
      details: 'New job created by service advisor'
    },
    {
      id: 4,
      userId: 1,
      action: 'UPDATE',
      entityType: 'Customer',
      entityId: 5,
      timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
      details: 'Customer contact information updated'
    },
    {
      id: 5,
      userId: 2,
      action: 'DELETE',
      entityType: 'Payment',
      entityId: 12,
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
      details: 'Payment deleted (soft delete)'
    }
  ],

  anomalies: [],

  checklist: {
    auditTrailComplete: true,
    allChangesTracked: true,
    noDataLoss: true,
    userActionsLogged: true,
    complianceScore: 100
  }
};

/**
 * Get sample financial dashboard data
 */
export function getFinancialDashboardData() {
  return {
    kpi: financialFixtures.kpi,
    profitability: financialFixtures.profitability,
    aging: financialFixtures.aging,
    cashflow: financialFixtures.cashflow
  };
}

/**
 * Get sample performance dashboard data
 */
export function getPerformanceDashboardData() {
  return {
    dashboard: performanceFixtures.dashboard,
    technicians: performanceFixtures.technicians
  };
}

/**
 * Get sample compliance dashboard data
 */
export function getComplianceDashboardData() {
  return {
    changes: complianceFixtures.audit,
    anomalies: complianceFixtures.anomalies,
    checklist: complianceFixtures.checklist,
    changeCount: complianceFixtures.audit.length,
    anomalyCount: complianceFixtures.anomalies.length,
    complianceScore: 100
  };
}

/**
 * Mock API responses for testing without database
 */
export const mockApiResponses = {
  '/api/reports/financial': (params: Record<string, string>) => {
    const report = params.report || 'kpi';
    const data = financialFixtures as Record<string, any>;
    return {
      success: true,
      data: data[report] || data.kpi,
      meta: `Financial ${report} report`,
      timestamp: new Date().toISOString()
    };
  },

  '/api/metrics/performance': (params: Record<string, string>) => {
    const metric = params.metric || 'dashboard';
    if (metric === 'dashboard') {
      return {
        success: true,
        data: performanceFixtures.dashboard,
        meta: 'Performance dashboard',
        timestamp: new Date().toISOString()
      };
    } else if (metric === 'technician') {
      return {
        success: true,
        data: performanceFixtures.technicians,
        meta: 'All technician metrics',
        timestamp: new Date().toISOString()
      };
    }
    return { success: false, error: 'Unknown metric' };
  },

  '/api/reports/compliance': (params: Record<string, string>) => {
    const report = params.report || 'audit';
    if (report === 'audit') {
      return {
        success: true,
        data: complianceFixtures.audit,
        meta: 'Compliance audit report',
        timestamp: new Date().toISOString()
      };
    } else if (report === 'anomalies') {
      return {
        success: true,
        data: complianceFixtures.anomalies,
        meta: 'Anomalies detected',
        timestamp: new Date().toISOString()
      };
    } else if (report === 'checklist') {
      return {
        success: true,
        data: complianceFixtures.checklist,
        meta: 'Compliance checklist',
        timestamp: new Date().toISOString()
      };
    }
    return { success: false, error: 'Unknown report' };
  }
};
