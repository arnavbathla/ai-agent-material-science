import { apiAuth } from '@/lib/auth/server';
import { buildSseResponse, agentChannel } from '@/lib/sse/stream';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('agent:read');
  if ('response' in a) return a.response;
  const { id } = await params;
  const agent = await prisma.agentRun.findFirst({
    where: { id, mission: { project: { organizationId: a.session.user.organizationId } } },
    select: { id: true },
  });
  if (!agent) return new Response('not found', { status: 404 });
  return buildSseResponse({ channel: agentChannel(id) });
}
