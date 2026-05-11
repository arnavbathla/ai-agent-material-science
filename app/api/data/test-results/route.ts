import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const a = await apiAuth('data:read');
  if ('response' in a) return a.response;
  const url = new URL(req.url);
  const projectId = url.searchParams.get('projectId') ?? undefined;
  const results = await prisma.testResult.findMany({
    where: {
      ...(projectId ? { projectId } : {}),
      project: { organizationId: a.session.user.organizationId },
    },
    orderBy: { createdAt: 'asc' },
    take: 500,
  });
  return NextResponse.json({ results });
}
