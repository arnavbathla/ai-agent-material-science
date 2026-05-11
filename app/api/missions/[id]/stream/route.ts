import { apiAuth } from '@/lib/auth/server';
import { buildSseResponse, missionChannel } from '@/lib/sse/stream';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAuth('mission:read');
  if ('response' in a) return a.response;
  const { id } = await params;
  const mission = await prisma.mission.findFirst({
    where: { id, project: { organizationId: a.session.user.organizationId } },
    select: { id: true },
  });
  if (!mission) return new Response('not found', { status: 404 });
  return buildSseResponse({ channel: missionChannel(id) });
}
