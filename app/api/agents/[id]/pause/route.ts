import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('agent:pause');
  if ('response' in a) return a.response;
  const { id } = await params;
  await prisma.agentRun.update({ where: { id }, data: { status: 'waiting_approval' } });
  return NextResponse.json({ ok: true });
}
