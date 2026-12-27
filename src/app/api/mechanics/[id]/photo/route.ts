import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import createPrisma from '@/lib/db';

const UPLOAD_DIR = join(process.cwd(), 'public', 'uploads', 'mechanics');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

async function ensureUploadDir() {
  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
  } catch (error) {
    console.error('Failed to create upload directory:', error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ ok: true });
  }

  try {
    const mechanicId = parseInt(id);

    // Validate mechanic exists
    const prisma = createPrisma();
    const mechanic = await prisma.user.findUnique({
      where: { id: mechanicId }
    });

    if (!mechanic) {
      await prisma.$disconnect();
      return NextResponse.json(
        { success: false, error: 'Mechanic not found' },
        { status: 404 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('photo') as File;

    if (!file) {
      await prisma.$disconnect();
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    // Validate file
    if (file.size > MAX_FILE_SIZE) {
      await prisma.$disconnect();
      return NextResponse.json(
        { success: false, error: 'File too large (max 5MB)' },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      await prisma.$disconnect();
      return NextResponse.json(
        { success: false, error: 'Invalid file type (JPEG/PNG only)' },
        { status: 400 }
      );
    }

    // Save file
    await ensureUploadDir();

    const timestamp = Date.now();
    const ext = file.name.split('.').pop() || 'jpg';
    const filename = `${mechanicId}_${timestamp}.${ext}`;
    const filepath = join(UPLOAD_DIR, filename);
    const photoUrl = `/uploads/mechanics/${filename}`;

    const bytes = await file.arrayBuffer();
    await writeFile(filepath, Buffer.from(bytes));

    // Update mechanic profile
    await prisma.mechanicProfile.upsert({
      where: { userId: mechanicId },
      update: { photoUrl },
      create: {
        userId: mechanicId,
        photoUrl,
        active: true
      }
    });

    await prisma.$disconnect();

    return NextResponse.json(
      { success: true, photoUrl },
      { status: 200 }
    );
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    console.error('Photo upload error:', errorMsg);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
