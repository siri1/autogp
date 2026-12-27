import { NextRequest, NextResponse } from 'next/server';
import { DataMigrationService } from '@/services/DataMigrationService';
import { successResponse, errorResponse } from '@/lib/response';
import createPrisma from '@/lib/db';

/**
 * GET /api/admin/migrations/branch
 * Check migration status
 */
export async function GET(req: NextRequest) {
  const prisma = createPrisma();
  const migrationService = new DataMigrationService(prisma);

  try {
    const status = await migrationService.getMigrationStatus();
    await prisma.$disconnect();

    return NextResponse.json(
      successResponse({
        status,
        message: status.status === 'completed'
          ? 'All records have been migrated to branches'
          : `${status.remaining} records pending branch migration`,
      })
    );
  } catch (error) {
    await prisma.$disconnect();
    console.error('GET /api/admin/migrations/branch error:', error);
    return NextResponse.json(
      errorResponse('Failed to check migration status', 'STATUS_ERROR'),
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/migrations/branch
 * Run branch migration for all existing records
 */
export async function POST(req: NextRequest) {
  const prisma = createPrisma();
  const migrationService = new DataMigrationService(prisma);

  try {
    // Check current status
    const currentStatus = await migrationService.getMigrationStatus();

    if (currentStatus.remaining === 0) {
      await prisma.$disconnect();
      return NextResponse.json(
        successResponse({
          status: 'completed',
          message: 'All records already migrated',
          migrated: 0,
        })
      );
    }

    // Run migration
    const result = await migrationService.runFullBranchMigration();
    await prisma.$disconnect();

    if (result.status === 'failed') {
      return NextResponse.json(
        errorResponse(result.error || 'Migration failed', 'MIGRATION_ERROR'),
        { status: 500 }
      );
    }

    return NextResponse.json(
      successResponse({
        status: 'completed',
        message: `Successfully migrated ${result.migrated} records to default branch`,
        migrated: result.migrated,
        total: result.total,
      }),
      { status: 201 }
    );
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('POST /api/admin/migrations/branch error:', error);
    return NextResponse.json(
      errorResponse(errorMsg, 'MIGRATION_ERROR'),
      { status: 500 }
    );
  }
}
