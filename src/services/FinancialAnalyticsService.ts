import createPrisma from '@/lib/db';
import { Prisma } from '@/generated/prisma/client';

// balances brought over from before are owed to us, but are not sales
const NOT_OPENING = { invoiceNumber: { not: { startsWith: 'OB-' } } };
type Decimal = Prisma.Decimal;

/**
 * Service for financial analytics and reporting
 * Provides KPI calculations, financial statements, and profitability analysis
 */

export interface FinancialKPIs {
  totalRevenue: number;
  totalCosts: number;
  grossProfit: number;
  grossMargin: number;
  outstandingInvoices: number;
  paidInvoices: number;
  collectionRate: number;
  averageInvoiceValue: number;
  invoicesCount: number;
}

export interface CustomerProfitability {
  customerId: number;
  customerName: string;
  totalRevenue: number;
  totalCosts: number;
  profitMargin: number;
  invoiceCount: number;
  averageTransaction: number;
}

export interface IncomeStatement {
  period: { start: Date; end: Date };
  revenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  operatingIncome: number;
  netIncome: number;
  margins: {
    gross: number;
    operating: number;
    net: number;
  };
}

/**
 * Calculate key financial KPIs
 */
export async function calculateFinancialKPIs(
  branchId?: number,
  days: number = 30
): Promise<FinancialKPIs> {
  const prisma = createPrisma();
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Build query filter
    const invoiceFilter: any = { issuedAt: { gte: startDate }, ...NOT_OPENING };
    if (branchId) invoiceFilter.branchId = branchId;

    // Get invoices
    const invoices = await prisma.invoice.findMany({
      where: invoiceFilter,
      include: { job: true }
    });

    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.total), 0);
    const totalCosts = invoices.reduce((sum, inv) => sum + Number(inv.job?.subtotal || 0), 0);
    const grossProfit = totalRevenue - totalCosts;

    // Get invoice status breakdown
    const paidInvoices = invoices.filter(inv => inv.status === 'PAID').length;
    const outstandingInvoices = invoices.filter(inv => inv.status === 'PENDING_PAYMENT').length;
    const collectionRate = invoices.length > 0 ? (paidInvoices / invoices.length) * 100 : 0;

    await prisma.$disconnect();

    return {
      totalRevenue,
      totalCosts,
      grossProfit,
      grossMargin: totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0,
      outstandingInvoices,
      paidInvoices,
      collectionRate,
      averageInvoiceValue: invoices.length > 0 ? totalRevenue / invoices.length : 0,
      invoicesCount: invoices.length
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get customer profitability analysis
 */
export async function getCustomerProfitability(
  branchId?: number,
  limit: number = 10
): Promise<CustomerProfitability[]> {
  const prisma = createPrisma();
  try {
    const invoiceFilter: any = { ...NOT_OPENING };
    if (branchId) invoiceFilter.branchId = branchId;

    const invoices = await prisma.invoice.findMany({
      where: invoiceFilter,
      include: {
        customer: true,
        job: true
      }
    });

    // Group by customer
    const customerMap = new Map<number, CustomerProfitability>();

    invoices.forEach(inv => {
      const customerId = inv.customerId;
      if (!customerMap.has(customerId)) {
        customerMap.set(customerId, {
          customerId,
          customerName: inv.customer.name,
          totalRevenue: 0,
          totalCosts: 0,
          profitMargin: 0,
          invoiceCount: 0,
          averageTransaction: 0
        });
      }

      const profit = customerMap.get(customerId)!;
      profit.totalRevenue += Number(inv.total);
      profit.totalCosts += Number(inv.job?.subtotal || 0);
      profit.invoiceCount++;
    });

    // Calculate margins and sort
    const result = Array.from(customerMap.values())
      .map(customer => ({
        ...customer,
        profitMargin:
          customer.totalRevenue > 0
            ? ((customer.totalRevenue - customer.totalCosts) / customer.totalRevenue) * 100
            : 0,
        averageTransaction: customer.invoiceCount > 0 ? customer.totalRevenue / customer.invoiceCount : 0
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, limit);

    await prisma.$disconnect();
    return result;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Generate income statement for period
 */
export async function generateIncomeStatement(
  startDate: Date,
  endDate: Date,
  branchId?: number
): Promise<IncomeStatement> {
  const prisma = createPrisma();
  try {
    const invoiceFilter: any = { issuedAt: { gte: startDate, lte: endDate }, ...NOT_OPENING };
    if (branchId) invoiceFilter.branchId = branchId;

    const invoices = await prisma.invoice.findMany({
      where: invoiceFilter,
      include: { job: true }
    });

    const revenue = invoices.reduce((sum, inv) => sum + Number(inv.total), 0);
    const costOfGoodsSold = invoices.reduce((sum, inv) => sum + Number(inv.job?.subtotal || 0), 0);
    const grossProfit = revenue - costOfGoodsSold;

    // Operating expenses (estimated as 20% of revenue for now)
    const operatingExpenses = revenue * 0.2;
    const operatingIncome = grossProfit - operatingExpenses;

    // Net income (after tax ~25%)
    const netIncome = operatingIncome * 0.75;

    await prisma.$disconnect();

    return {
      period: { start: startDate, end: endDate },
      revenue,
      costOfGoodsSold,
      grossProfit,
      operatingExpenses,
      operatingIncome,
      netIncome,
      margins: {
        gross: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
        operating: revenue > 0 ? (operatingIncome / revenue) * 100 : 0,
        net: revenue > 0 ? (netIncome / revenue) * 100 : 0
      }
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get revenue by service type
 */
export async function getRevenueByServiceType(
  branchId?: number,
  days: number = 30
): Promise<Record<string, number>> {
  const prisma = createPrisma();
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const appointmentFilter: any = { createdAt: { gte: startDate } };
    if (branchId) appointmentFilter.branchId = branchId;

    const appointments = await prisma.appointment.findMany({
      where: appointmentFilter,
      include: {
        jobCard: {
          include: { invoice: true }
        }
      }
    });

    const revenueByType: Record<string, number> = {};

    appointments.forEach(apt => {
      const serviceType = apt.serviceType;
      const amount = apt.jobCard?.invoice?.total ? Number(apt.jobCard.invoice.total) : 0;

      if (!revenueByType[serviceType]) {
        revenueByType[serviceType] = 0;
      }
      revenueByType[serviceType] += amount;
    });

    await prisma.$disconnect();
    return revenueByType;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Calculate cash flow for period
 */
export async function calculateCashFlow(
  startDate: Date,
  endDate: Date,
  branchId?: number
) {
  const prisma = createPrisma();
  try {
    const paymentFilter: any = { paymentDate: { gte: startDate, lte: endDate } };
    if (branchId) paymentFilter.branchId = branchId;

    const payments = await prisma.payment.findMany({
      where: paymentFilter
    });

    const invoiceFilter: any = { issuedAt: { gte: startDate, lte: endDate }, ...NOT_OPENING };
    if (branchId) invoiceFilter.branchId = branchId;

    const invoices = await prisma.invoice.findMany({
      where: invoiceFilter
    });

    const inflow = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const outflow = invoices.reduce((sum, i) => sum + Number(i.subtotal), 0);
    const netCashFlow = inflow - outflow;

    await prisma.$disconnect();

    return {
      period: { start: startDate, end: endDate },
      cashInflow: inflow,
      cashOutflow: outflow,
      netCashFlow,
      paymentCount: payments.length,
      invoiceCount: invoices.length
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get aging analysis of receivables
 */
export async function getReceivablesAging(branchId?: number) {
  const prisma = createPrisma();
  try {
    const today = new Date();
    const invoiceFilter: any = { status: { in: ['PENDING_PAYMENT', 'PARTIAL_PAYMENT'] } };
    if (branchId) invoiceFilter.branchId = branchId;

    const unpaidInvoices = await prisma.invoice.findMany({
      where: invoiceFilter,
      include: { customer: true }
    });

    const aging = {
      current: [] as any[],
      overdue30: [] as any[],
      overdue60: [] as any[],
      overdue90: [] as any[]
    };

    unpaidInvoices.forEach(inv => {
      const daysOverdue = Math.floor(
        (today.getTime() - (inv.dueDate?.getTime() || inv.issuedAt.getTime())) / (1000 * 60 * 60 * 24)
      );

      const item = {
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customer.name,
        amount: inv.total,
        daysOverdue
      };

      if (daysOverdue <= 0) aging.current.push(item);
      else if (daysOverdue <= 30) aging.overdue30.push(item);
      else if (daysOverdue <= 60) aging.overdue60.push(item);
      else aging.overdue90.push(item);
    });

    await prisma.$disconnect();

    return {
      current: { count: aging.current.length, total: aging.current.reduce((s, i) => s + Number(i.amount), 0) },
      overdue30: { count: aging.overdue30.length, total: aging.overdue30.reduce((s, i) => s + Number(i.amount), 0) },
      overdue60: { count: aging.overdue60.length, total: aging.overdue60.reduce((s, i) => s + Number(i.amount), 0) },
      overdue90: { count: aging.overdue90.length, total: aging.overdue90.reduce((s, i) => s + Number(i.amount), 0) },
      detail: aging
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}
