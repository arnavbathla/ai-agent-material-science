import { NextResponse } from 'next/server';
import { apiAuth } from '@/lib/auth/server';
import { listAvailableProviders, defaultProviderId, defaultModelName } from '@/lib/model-providers/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const a = await apiAuth('settings:read');
  if ('response' in a) return a.response;
  const providers = await listAvailableProviders();
  return NextResponse.json({
    defaultProviderId: defaultProviderId(),
    defaultModelName: defaultModelName(),
    providers,
  });
}
