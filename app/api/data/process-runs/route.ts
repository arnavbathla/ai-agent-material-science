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
  const runs = await prisma.processRun.findMany({
    where: {
      ...(projectId ? { projectId } : {}),
      project: { organizationId: a.session.user.organizationId },
    },
    orderBy: { startedAt: 'asc' },
    take: 200,
  });
  return NextResponse.json({ runs });
}
