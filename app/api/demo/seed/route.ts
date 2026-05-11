import { apiAuth } from '@/lib/auth/server';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  const a = await apiAuth('org:admin');
  if ('response' in a) return a.response;
  // We deliberately do NOT run the seed via the web app. The seed must be run
  // from the CLI (`pnpm db:seed`) so destructive deletes happen with explicit
  // operator intent. This endpoint exists for completeness per spec section 16.
  return NextResponse.json(
    {
      ok: false,
      message: 'Run `pnpm db:seed` from the CLI (or `docker compose exec app pnpm db:seed`).',
    },
    { status: 200 },
  );
}
