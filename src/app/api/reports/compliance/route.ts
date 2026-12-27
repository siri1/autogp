import { NextRequest, NextResponse } from 'next/server';
import {
  generateComplianceReport,
  getUserActions,
  findAnomalies,
  generateComplianceChecklistReport,
  formatAuditLogsAsCSV,
  getEntityHistory
} from '@/services/AuditQueryService';
import { successResponse, errorResponse } from '@/lib/response';

/**
 * GET /api/reports/compliance
 * Get compliance and audit reports
 * Query params: report=audit|anomalies|checklist|useractions, startDate, endDate, userId
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get('report') || 'audit';
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');
    const userIdStr = searchParams.get('userId');
    const entityType = searchParams.get('entityType');
    const entityIdStr = searchParams.get('entityId');

    const startDate = startDateStr ? new Date(startDateStr) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = endDateStr ? new Date(endDateStr) : new Date();
    const userId = userIdStr ? parseInt(userIdStr, 10) : undefined;
    const entityId = entityIdStr ? parseInt(entityIdStr, 10) : undefined;

    let result: any;

    switch (reportType) {
      case 'audit':
        result = await generateComplianceReport(startDate, endDate);
        return NextResponse.json(successResponse(result));

      case 'anomalies':
        result = await findAnomalies(startDate, endDate);
        return NextResponse.json(successResponse(result));

      case 'checklist':
        result = await generateComplianceChecklistReport(startDate, endDate);
        return NextResponse.json(successResponse(result));

      case 'useractions':
        if (!userId) {
          return NextResponse.json(errorResponse('userId is required for user actions report', 'MISSING_PARAMETER', 400), { status: 400 });
        }
        const days = parseInt(searchParams.get('days') || '30', 10);
        result = await getUserActions(userId, days);
        return NextResponse.json(successResponse({ actions: result, count: result.length }));

      case 'entityhistory':
        if (!entityType || !entityId) {
          return NextResponse.json(errorResponse(
            'entityType and entityId are required for entity history',
            'MISSING_PARAMETER',
            400
          ), { status: 400 });
        }
        result = await getEntityHistory(entityType, entityId);
        return NextResponse.json(successResponse({ history: result, count: result.length }));

      default:
        return NextResponse.json(errorResponse(`Unknown report type: ${reportType}`, 'INVALID_REPORT_TYPE', 400), { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Compliance report error:', message);
    return NextResponse.json(errorResponse(message, 'REPORT_ERROR', 500), { status: 500 });
  }
}

/**
 * POST /api/reports/compliance/export
 * Export compliance report in various formats
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reportType, format = 'json', startDate, endDate } = body;

    const startDateObj = new Date(startDate);
    const endDateObj = new Date(endDate);

    let reportData: any;

    if (reportType === 'audit') {
      reportData = await generateComplianceReport(startDateObj, endDateObj);
    } else if (reportType === 'anomalies') {
      reportData = await findAnomalies(startDateObj, endDateObj);
    } else if (reportType === 'checklist') {
      reportData = await generateComplianceChecklistReport(startDateObj, endDateObj);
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
      // For audit logs specifically
      if (reportType === 'audit') {
        const logs = await generateComplianceReport(startDateObj, endDateObj);
        // Convert audit data to appropriate format
        return new NextResponse(JSON.stringify(logs), {
          headers: {
            'Content-Type': 'text/csv',
            'Content-Disposition': 'attachment; filename="compliance-report.csv"'
          }
        });
      }
      return NextResponse.json(errorResponse('CSV export not supported for this report type', 'UNSUPPORTED_FORMAT', 400), { status: 400 });
    } else {
      return NextResponse.json(errorResponse('Unsupported export format', 'UNSUPPORTED_FORMAT', 400), { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Report export error:', message);
    return NextResponse.json(errorResponse(message, 'EXPORT_ERROR', 500), { status: 500 });
  }
}
