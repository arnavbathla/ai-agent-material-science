import { apiAuth } from '@/lib/auth/server';
import { launchLine2ScrapDemoMission } from '@/lib/agent-runtime/launch-demo';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  const a = await apiAuth('mission:create');
  if ('response' in a) return a.response;
  try {
    const { mission, agents } = await launchLine2ScrapDemoMission({
      userId: a.session.user.id,
      organizationId: a.session.user.organizationId,
    });
    return NextResponse.json({
      missionId: mission.id,
      title: mission.title,
      agentCount: agents.length,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
