import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enqueueMissionOrchestration } from '@/lib/agent-runtime/queue';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const createSchema = z.object({
  projectId: z.string(),
  title: z.string().min(3),
  objective: z.string().min(5),
  priority: z.enum(['low', 'normal', 'high', 'critical']).default('normal'),
});

export async function GET(req: Request) {
  const a = await apiAuth('mission:read');
  if ('response' in a) return a.response;
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const projectId = url.searchParams.get('projectId');
  const where: any = {
    project: { organizationId: a.session.user.organizationId },
  };
  if (status) where.status = status;
  if (projectId) where.projectId = projectId;
  const missions = await prisma.mission.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      project: { select: { id: true, name: true, productArea: true } },
      agents: { select: { id: true, agentType: true, status: true, title: true } },
      artifacts: { select: { id: true, type: true, status: true, title: true, createdAt: true } },
      _count: { select: { agents: true, artifacts: true } },
    },
  });
  return NextResponse.json({ missions });
}

export async function POST(req: Request) {
  const a = await apiAuth('mission:create');
  if ('response' in a) return a.response;
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid input', details: parsed.error.flatten() }, { status: 400 });
  }
  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, organizationId: a.session.user.organizationId },
  });
  if (!project) {
    return NextResponse.json({ error: 'project not found' }, { status: 404 });
  }
  const mission = await prisma.mission.create({
    data: {
      projectId: project.id,
      title: parsed.data.title,
      objective: parsed.data.objective,
      priority: parsed.data.priority,
      createdById: a.session.user.id,
      status: 'draft',
    },
  });
  return NextResponse.json({ mission });
}
