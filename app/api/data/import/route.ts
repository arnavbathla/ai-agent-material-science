import { NextResponse } from 'next/server';
import { apiAuth } from '@/lib/auth/server';
import { prisma } from '@/lib/db/prisma';
import {
  importCellLotsCsv,
  importMaterialBatchesCsv,
  importProcessRunsCsv,
  importTestResultsCsv,
  parseCsv,
} from '@/lib/csv/import';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: Request) {
  const a = await apiAuth('data:write');
  if ('response' in a) return a.response;
  const url = new URL(req.url);
  const entity = url.searchParams.get('entity');
  const projectId = url.searchParams.get('projectId');
  if (!entity || !projectId) {
    return NextResponse.json({ error: 'entity and projectId required' }, { status: 400 });
  }
  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId: a.session.user.organizationId },
  });
  if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  const text = await req.text();
  const rows = parseCsv(text);
  let result;
  if (entity === 'material_batches') result = await importMaterialBatchesCsv(rows, projectId);
  else if (entity === 'process_runs') result = await importProcessRunsCsv(rows, projectId);
  else if (entity === 'cell_lots') result = await importCellLotsCsv(rows, projectId);
  else if (entity === 'test_results') result = await importTestResultsCsv(rows, projectId);
  else return NextResponse.json({ error: 'Unknown entity' }, { status: 400 });
  return NextResponse.json({ ok: true, result });
}
