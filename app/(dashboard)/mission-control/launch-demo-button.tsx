'use client';

import { useEffect, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Beaker, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export function LaunchDemoButton() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const searchParams = useSearchParams();

  function launch() {
    startTransition(async () => {
      const res = await fetch('/api/demo/launch-line-2-scrap-mission', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error ?? 'Failed to launch');
        return;
      }
      toast.success('Mission launched');
      router.push(`/missions/${json.missionId}`);
    });
  }

  // Allow ?demo=1 (from sidebar/topbar) to auto-trigger
  useEffect(() => {
    if (searchParams.get('demo') === '1' && !pending) {
      // strip the param so refresh doesn't relaunch
      const url = new URL(window.location.href);
      url.searchParams.delete('demo');
      window.history.replaceState(null, '', url.toString());
      launch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return (
    <Button onClick={launch} disabled={pending} variant="amber" size="sm">
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Beaker className="size-3.5" />}
      {pending ? 'Launching…' : 'Launch demo mission'}
    </Button>
  );
}
