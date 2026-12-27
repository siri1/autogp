import createPrisma from '@/lib/db';

/**
 * Service for tracking and calculating service quality metrics
 * Monitors technician performance, job efficiency, and SLA compliance
 */

export interface TechnicianMetrics {
  technicianId: number;
  name: string;
  jobsCompleted: number;
  averageCompletionTime: number; // hours
  utilizationRate: number; // percentage
  firstTimeFixRate: number; // percentage
  qualityScore: number; // 0-100
}

export interface JobMetrics {
  jobId: number;
  jobNumber: string;
  estimatedTime: number; // hours
  actualTime: number; // hours
  efficiency: number; // percentage
  onTimeCompletion: boolean;
  qualityIssues: number;
}

export interface ServiceQualityDashboard {
  period: { start: Date; end: Date };
  totalJobs: number;
  completedJobs: number;
  onTimeRate: number; // percentage
  averageCompletionTime: number; // hours
  technicians: TechnicianMetrics[];
  averageQualityScore: number;
  slaMissedCount: number;
}

/**
 * Calculate metrics for a technician
 */
export async function getTechnicianMetrics(
  technicianId: number,
  days: number = 30
): Promise<TechnicianMetrics> {
  const prisma = createPrisma();
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const jobs = await prisma.job.findMany({
      where: {
        assignedTechnicianId: technicianId,
        closedAt: { gte: startDate }
      },
      include: { assignedTechnician: true }
    });

    const technician = await prisma.user.findUnique({
      where: { id: technicianId }
    });

    if (!jobs.length || !technician) {
      await prisma.$disconnect();
      return {
        technicianId,
        name: technician?.name || 'Unknown',
        jobsCompleted: 0,
        averageCompletionTime: 0,
        utilizationRate: 0,
        firstTimeFixRate: 0,
        qualityScore: 0
      };
    }

    // Calculate metrics
    const completedJobs = jobs.filter(j => j.cardStatus === 'INVOICED' || j.cardStatus === 'PAID').length;
    const totalTimeSpent = jobs.reduce((sum, job) => {
      if (job.startDate && job.actualCompletionDate) {
        const start = new Date(job.startDate).getTime();
        const end = new Date(job.actualCompletionDate).getTime();
        return sum + (end - start) / (1000 * 60 * 60); // Convert to hours
      }
      return sum;
    }, 0);

    const averageCompletionTime = completedJobs > 0 ? totalTimeSpent / completedJobs : 0;

    // First time fix rate (jobs with no rework)
    const firstTimeFixJobs = jobs.filter(j => !j.notes?.includes('rework')).length;
    const firstTimeFixRate = jobs.length > 0 ? (firstTimeFixJobs / jobs.length) * 100 : 0;

    // Quality score (0-100) based on completion rate and first-time fix
    const qualityScore = (completedJobs / jobs.length) * 50 + (firstTimeFixRate / 100) * 50;

    // Utilization rate
    const workingDays = Math.ceil(days * (5 / 7)); // Assume 5-day work week
    const utilizationRate = Math.min((jobs.length / workingDays) * 100, 100);

    await prisma.$disconnect();

    return {
      technicianId,
      name: technician.name,
      jobsCompleted: completedJobs,
      averageCompletionTime,
      utilizationRate,
      firstTimeFixRate,
      qualityScore
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Get all technician metrics for comparison
 */
export async function getAllTechnicianMetrics(
  branchId?: number,
  days: number = 30
): Promise<TechnicianMetrics[]> {
  const prisma = createPrisma();
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const jobFilter: any = { closedAt: { gte: startDate } };
    if (branchId) jobFilter.branchId = branchId;

    const jobs = await prisma.job.findMany({
      where: jobFilter,
      include: { assignedTechnician: true }
    });

    // Group by technician
    const technicianMap = new Map<number, any[]>();
    jobs.forEach(job => {
      if (job.assignedTechnicianId) {
        if (!technicianMap.has(job.assignedTechnicianId)) {
          technicianMap.set(job.assignedTechnicianId, []);
        }
        technicianMap.get(job.assignedTechnicianId)!.push(job);
      }
    });

    // Calculate metrics for each technician
    const metrics: TechnicianMetrics[] = [];

    for (const [technicianId, techJobs] of technicianMap) {
      const technician = await prisma.user.findUnique({
        where: { id: technicianId }
      });

      if (!technician) continue;

      const completedJobs = techJobs.filter(j => j.cardStatus === 'INVOICED' || j.cardStatus === 'PAID').length;
      const firstTimeFixJobs = techJobs.filter(j => !j.notes?.includes('rework')).length;

      const totalTimeSpent = techJobs.reduce((sum, job) => {
        if (job.startDate && job.actualCompletionDate) {
          const start = new Date(job.startDate).getTime();
          const end = new Date(job.actualCompletionDate).getTime();
          return sum + (end - start) / (1000 * 60 * 60);
        }
        return sum;
      }, 0);

      metrics.push({
        technicianId,
        name: technician.name,
        jobsCompleted: completedJobs,
        averageCompletionTime: completedJobs > 0 ? totalTimeSpent / completedJobs : 0,
        utilizationRate: Math.min((techJobs.length / 22) * 100, 100), // 22 working days avg/month
        firstTimeFixRate: techJobs.length > 0 ? (firstTimeFixJobs / techJobs.length) * 100 : 0,
        qualityScore:
          (completedJobs / techJobs.length) * 50 + ((firstTimeFixJobs / techJobs.length) * 100 / 100) * 50
      });
    }

    await prisma.$disconnect();
    return metrics.sort((a, b) => b.qualityScore - a.qualityScore);
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Calculate job efficiency metrics
 */
export async function getJobMetrics(jobId: number): Promise<JobMetrics> {
  const prisma = createPrisma();
  try {
    const job = await prisma.job.findUnique({
      where: { id: jobId }
    });

    if (!job) {
      await prisma.$disconnect();
      throw new Error('Job not found');
    }

    const startDate = new Date(job.startDate);
    const endDate = job.actualCompletionDate ? new Date(job.actualCompletionDate) : new Date();
    const actualTime = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60);

    // Estimated time from items (sum of labor hours if available)
    const estimatedTime = 8; // Default estimate

    // Efficiency = (estimated / actual) * 100
    const efficiency = (estimatedTime / actualTime) * 100;

    // Check if completed on time
    const dueDate = new Date(job.estimatedCompletionDate);
    const onTimeCompletion = endDate <= dueDate;

    await prisma.$disconnect();

    return {
      jobId,
      jobNumber: job.jobNumber,
      estimatedTime,
      actualTime,
      efficiency: Math.min(efficiency, 200), // Cap at 200% for efficiency
      onTimeCompletion,
      qualityIssues: job.notes?.includes('issue') ? 1 : 0
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

/**
 * Generate service quality dashboard
 */
export async function generateServiceQualityDashboard(
  branchId?: number,
  days: number = 30
): Promise<ServiceQualityDashboard> {
  const prisma = createPrisma();
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const jobFilter: any = { closedAt: { gte: startDate } };
    if (branchId) jobFilter.branchId = branchId;

    const jobs = await prisma.job.findMany({
      where: jobFilter
    });

    const completedJobs = jobs.filter(j => j.cardStatus === 'INVOICED' || j.cardStatus === 'PAID').length;
    const onTimeJobs = jobs.filter(j => {
      const due = new Date(j.estimatedCompletionDate);
      const actual = j.actualCompletionDate ? new Date(j.actualCompletionDate) : new Date();
      return actual <= due;
    }).length;

    const totalTime = jobs.reduce((sum, job) => {
      if (job.actualCompletionDate) {
        const start = new Date(job.startDate).getTime();
        const end = new Date(job.actualCompletionDate).getTime();
        return sum + (end - start) / (1000 * 60 * 60);
      }
      return sum;
    }, 0);

    // Get technician metrics
    const technicians = await getAllTechnicianMetrics(branchId, days);

    const averageQualityScore = technicians.length > 0 ? technicians.reduce((s, t) => s + t.qualityScore, 0) / technicians.length : 0;

    await prisma.$disconnect();

    return {
      period: { start: startDate, end: new Date() },
      totalJobs: jobs.length,
      completedJobs,
      onTimeRate: jobs.length > 0 ? (onTimeJobs / jobs.length) * 100 : 0,
      averageCompletionTime: completedJobs > 0 ? totalTime / completedJobs : 0,
      technicians,
      averageQualityScore,
      slaMissedCount: jobs.length - onTimeJobs
    };
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}
