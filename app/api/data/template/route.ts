import { NextResponse } from 'next/server';
import { apiAuth } from '@/lib/auth/server';
import { csvTemplate, type CsvEntity, CSV_TEMPLATES } from '@/lib/csv/templates';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const a = await apiAuth('data:read');
  if ('response' in a) return a.response;
  const url = new URL(req.url);
  const entity = url.searchParams.get('entity') as CsvEntity | null;
  if (!entity || !(entity in CSV_TEMPLATES)) {
    return NextResponse.json({ error: 'Unknown entity' }, { status: 400 });
  }
  const csv = csvTemplate(entity);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${entity}_template.csv"`,
    },
  });
}
