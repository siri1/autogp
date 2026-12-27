import { NextRequest, NextResponse } from 'next/server';
import { BranchService } from '@/services/BranchService';
import { successResponse, listResponse, errorResponse } from '@/lib/response';
import { getPaginationParams } from '@/lib/pagination';
import createPrisma from '@/lib/db';

export async function GET(req: NextRequest) {
  const prisma = createPrisma();
  const branchService = new BranchService(prisma);

  try {
    const branches = await branchService.listBranches();
    await prisma.$disconnect();

    return NextResponse.json(
      successResponse(branches)
    );
  } catch (error) {
    await prisma.$disconnect();
    console.error('GET /api/admin/branch error:', error);
    return NextResponse.json(
      errorResponse('Failed to fetch branches', 'FETCH_ERROR'),
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const prisma = createPrisma();
  const branchService = new BranchService(prisma);

  try {
    const body = await req.json();

    // Validate required fields
    if (!body.name || !body.code) {
      return NextResponse.json(
        errorResponse('Name and code are required', 'VALIDATION_ERROR'),
        { status: 400 }
      );
    }

    const branch = await branchService.createBranch(body);
    await prisma.$disconnect();

    return NextResponse.json(
      successResponse(branch),
      { status: 201 }
    );
  } catch (error) {
    await prisma.$disconnect();
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error('POST /api/admin/branch error:', error);
    return NextResponse.json(
      errorResponse(errorMsg, 'CREATE_ERROR'),
      { status: 400 }
    );
  }
}
