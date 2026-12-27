import { NextRequest, NextResponse } from 'next/server';
import {
  calculateFinancialKPIs,
  generateIncomeStatement,
  getCustomerProfitability,
  getReceivablesAging,
  calculateCashFlow
} from '@/services/FinancialAnalyticsService';
import { successResponse, errorResponse, listResponse } from '@/lib/response';

/**
 * GET /api/reports/financial
 * Get financial reports and analytics
 * Query params: report=kpi|income|profitability|aging|cashflow, startDate, endDate, branchId
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get('report') || 'kpi';
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');
    const branchId = searchParams.get('branchId');
    const daysStr = searchParams.get('days') || '30';

    const startDate = startDateStr ? new Date(startDateStr) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const days = parseInt(daysStr, 10);
    const bid = branchId ? parseInt(branchId, 10) : undefined;

    let result: any;

    switch (reportType) {
      case 'kpi':
        result = await calculateFinancialKPIs(bid, days);
        return NextResponse.json(successResponse(result));

      case 'income':
        result = await generateIncomeStatement(startDate, endDate, bid);
        return NextResponse.json(successResponse(result));

      case 'profitability':
        result = await getCustomerProfitability(bid, 20);
        return NextResponse.json(listResponse(result, result.length, 1, 20));

      case 'aging':
        result = await getReceivablesAging(bid);
        return NextResponse.json(successResponse(result));

      case 'cashflow':
        result = await calculateCashFlow(startDate, endDate, bid);
        return NextResponse.json(successResponse(result));

      default:
        return NextResponse.json(errorResponse(`Unknown report type: ${reportType}`, 'INVALID_REPORT_TYPE', 400), { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Financial report error:', message);
    return NextResponse.json(errorResponse(message, 'REPORT_ERROR', 500), { status: 500 });
  }
}

/**
 * POST /api/reports/financial/export
 * Export financial report in various formats
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reportType, format = 'json', startDate, endDate, branchId } = body;

    const startDateObj = new Date(startDate);
    const endDateObj = new Date(endDate);
    const bid = branchId ? parseInt(branchId, 10) : undefined;

    let reportData: any;

    if (reportType === 'income') {
      reportData = await generateIncomeStatement(startDateObj, endDateObj, bid);
    } else if (reportType === 'profitability') {
      reportData = await getCustomerProfitability(bid);
    } else if (reportType === 'aging') {
      reportData = await getReceivablesAging(bid);
    } else {
      return NextResponse.json(errorResponse('Invalid report type', 'INVALID_REPORT_TYPE', 400), { status: 400 });
    }

    if (format === 'json') {
      return NextResponse.json({
        success: true,
        data: reportData,
        format: 'json',
        timestamp: new Date().toISOString()
      });
    } else if (format === 'csv') {
      // Convert to CSV
      const csv = convertToCSV(reportData);
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="report.csv"'
        }
      });
    } else {
      return NextResponse.json(errorResponse('Unsupported export format', 'UNSUPPORTED_FORMAT', 400), { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Report export error:', message);
    return NextResponse.json(errorResponse(message, 'EXPORT_ERROR', 500), { status: 500 });
  }
}

/**
 * Helper function to convert data to CSV format
 */
function convertToCSV(data: any): string {
  if (Array.isArray(data)) {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const rows = data.map(row => headers.map(header => JSON.stringify(row[header])).join(','));

    return [headers.join(','), ...rows].join('\n');
  } else {
    const headers = Object.keys(data);
    const values = headers.map(h => JSON.stringify(data[h])).join(',');
    return `${headers.join(',')}\n${values}`;
  }
}
