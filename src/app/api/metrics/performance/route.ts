import { NextRequest, NextResponse } from 'next/server';
import {
  getTechnicianMetrics,
  getAllTechnicianMetrics,
  getJobMetrics,
  generateServiceQualityDashboard
} from '@/services/MetricsService';
import { successResponse, errorResponse, listResponse } from '@/lib/response';

/**
 * GET /api/metrics/performance
 * Get performance and quality metrics
 * Query params: metric=dashboard|technician|job, technicianId, jobId, branchId, days
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const metricType = searchParams.get('metric') || 'dashboard';
    const technicianId = searchParams.get('technicianId');
    const jobId = searchParams.get('jobId');
    const branchId = searchParams.get('branchId');
    const daysStr = searchParams.get('days') || '30';

    const days = parseInt(daysStr, 10);
    const bid = branchId ? parseInt(branchId, 10) : undefined;

    let result: any;

    switch (metricType) {
      case 'dashboard':
        result = await generateServiceQualityDashboard(bid, days);
        return NextResponse.json(successResponse(result));

      case 'technician':
        if (!technicianId) {
          const metrics = await getAllTechnicianMetrics(bid, days);
          return NextResponse.json(listResponse(
            metrics,
            metrics.length,
            1,
            20
          ));
        } else {
          const tid = parseInt(technicianId, 10);
          result = await getTechnicianMetrics(tid, days);
          return NextResponse.json(successResponse(result));
        }

      case 'job':
        if (!jobId) {
          return NextResponse.json(errorResponse('jobId is required for job metrics', 'MISSING_PARAMETER', 400), { status: 400 });
        }
        const jid = parseInt(jobId, 10);
        result = await getJobMetrics(jid);
        return NextResponse.json(successResponse(result));

      default:
        return NextResponse.json(errorResponse(`Unknown metric type: ${metricType}`, 'INVALID_METRIC', 400), { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Metrics error:', message);
    return NextResponse.json(errorResponse(message, 'METRICS_ERROR', 500), { status: 500 });
  }
}

/**
 * POST /api/metrics/performance/comparison
 * Compare metrics between technicians or time periods
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { comparison = 'technicians', branchId, days = 30 } = body;

    const bid = branchId ? parseInt(branchId, 10) : undefined;

    if (comparison === 'technicians') {
      const metrics = await getAllTechnicianMetrics(bid, days);

      // Calculate average metrics
      const avgQualityScore = metrics.length > 0 ? metrics.reduce((s, m) => s + m.qualityScore, 0) / metrics.length : 0;
      const avgUtilization = metrics.length > 0 ? metrics.reduce((s, m) => s + m.utilizationRate, 0) / metrics.length : 0;
      const avgFirstTimeFixRate = metrics.length > 0 ? metrics.reduce((s, m) => s + m.firstTimeFixRate, 0) / metrics.length : 0;

      return NextResponse.json(successResponse(
        {
          metrics,
          summary: {
            topPerformer: metrics[0],
            averageQualityScore: avgQualityScore,
            averageUtilization: avgUtilization,
            averageFirstTimeFixRate: avgFirstTimeFixRate
          }
        }
      ));
    }

    return NextResponse.json(errorResponse(`Unknown comparison type: ${comparison}`, 'INVALID_COMPARISON', 400), { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Comparison error:', message);
    return NextResponse.json(errorResponse(message, 'COMPARISON_ERROR', 500), { status: 500 });
  }
}
