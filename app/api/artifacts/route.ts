import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const a = await apiAuth('artifact:read');
  if ('response' in a) return a.response;
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const type = url.searchParams.get('type');
  const missionId = url.searchParams.get('missionId');
  const where: any = {
    mission: { project: { organizationId: a.session.user.organizationId } },
  };
  if (status) where.status = status;
  if (type) where.type = type;
  if (missionId) where.missionId = missionId;
  const artifacts = await prisma.artifact.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      mission: { select: { id: true, title: true } },
      approvals: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  return NextResponse.json({ artifacts });
}
