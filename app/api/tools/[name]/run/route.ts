import { apiAuth } from '@/lib/auth/server';
import { getTool } from '@/lib/tools';
import { hasPermission } from '@/lib/permissions';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const a = await apiAuth('tool:run');
  if ('response' in a) return a.response;
  const { name } = await params;
  const tool = getTool(name);
  if (!tool) return NextResponse.json({ error: 'unknown tool' }, { status: 404 });
  if (!hasPermission(a.session.user.role, tool.permission)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  try {
    const parsed = tool.inputSchema.parse(body);
    const result = await tool.handler(parsed, {
      organizationId: a.session.user.organizationId,
      userId: a.session.user.id,
      projectId: body.projectId,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
