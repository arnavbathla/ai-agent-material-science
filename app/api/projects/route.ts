import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';
import { z } from 'zod';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  productArea: z.enum([
    'dry_electrode',
    'silicon_anode',
    'cathode',
    'electrolyte',
    'formation',
    'qa',
    'qualification',
  ]),
});

export async function GET() {
  const a = await apiAuth('data:read');
  if ('response' in a) return a.response;
  const projects = await prisma.project.findMany({
    where: { organizationId: a.session.user.organizationId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { missions: true, materialBatches: true, cellLots: true } } },
  });
  return NextResponse.json({ projects });
}

export async function POST(req: Request) {
  const a = await apiAuth('data:write');
  if ('response' in a) return a.response;
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'invalid input' }, { status: 400 });
  const project = await prisma.project.create({
    data: {
      organizationId: a.session.user.organizationId,
      name: parsed.data.name,
      description: parsed.data.description,
      productArea: parsed.data.productArea,
    },
  });
  return NextResponse.json({ project });
}
