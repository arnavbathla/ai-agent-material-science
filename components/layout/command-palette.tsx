'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  Activity,
  AlertTriangle,
  Beaker,
  ClipboardCheck,
  Database,
  GitBranch,
  LayoutDashboard,
  Settings,
  Sparkles,
  TestTube,
  Workflow,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { toast } from 'sonner';

interface Item {
  id: string;
  label: string;
  hint?: string;
  Icon?: React.ComponentType<{ className?: string }>;
  href?: string;
  action?: () => void | Promise<void>;
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const router = useRouter();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenChange]);

  const items: Item[] = [
    { id: 'go-mc', label: 'Go to Mission Control', Icon: LayoutDashboard, href: '/mission-control' },
    { id: 'go-missions', label: 'Go to Missions', Icon: Sparkles, href: '/missions' },
    { id: 'go-agents', label: 'Go to Agents', Icon: Activity, href: '/agents' },
    { id: 'go-data', label: 'Go to Data', Icon: Database, href: '/data' },
    { id: 'go-genealogy', label: 'Go to Genealogy', Icon: GitBranch, href: '/genealogy' },
    { id: 'go-yield', label: 'Go to Yield War Room', Icon: AlertTriangle, href: '/yield-war-room' },
    { id: 'go-experiments', label: 'Go to Experiments', Icon: TestTube, href: '/experiments' },
    { id: 'go-pw', label: 'Go to Process Windows', Icon: Workflow, href: '/process-windows' },
    { id: 'go-qual', label: 'Go to Qualification', Icon: ClipboardCheck, href: '/qualification' },
    { id: 'go-settings', label: 'Settings', Icon: Settings, href: '/settings' },
    {
      id: 'launch-demo',
      label: 'Launch demo mission (Line 2 scrap)',
      hint: 'Spawns 7 specialist agents',
      Icon: Beaker,
      action: async () => {
        const res = await fetch('/api/demo/launch-line-2-scrap-mission', { method: 'POST' });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error ?? 'Failed to launch');
          return;
        }
        toast.success('Mission launched');
        router.push(`/missions/${json.missionId}`);
      },
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">Quick actions and navigation</DialogDescription>
        <Command className="bg-bg-panel" loop>
          <Command.Input
            placeholder="Search · jump · run a command…"
            className="w-full border-b border-line bg-transparent px-4 py-3 text-sm outline-none placeholder:text-fg-muted"
          />
          <Command.List className="max-h-[360px] overflow-y-auto p-1.5 scroll-area-thin">
            <Command.Empty className="px-3 py-6 text-center text-xs text-fg-muted">
              No results.
            </Command.Empty>
            <Command.Group heading="Navigate" className="text-2xs uppercase tracking-wide text-fg-muted">
              {items
                .filter((i) => i.href)
                .map((i) => (
                  <Command.Item
                    key={i.id}
                    value={i.label}
                    onSelect={() => {
                      onOpenChange(false);
                      if (i.href) router.push(i.href);
                    }}
                    className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm aria-selected:bg-bg-panelAlt"
                  >
                    {i.Icon && <i.Icon className="size-3.5 text-fg-dim" />}
                    {i.label}
                  </Command.Item>
                ))}
            </Command.Group>
            <Command.Group heading="Actions" className="text-2xs uppercase tracking-wide text-fg-muted">
              {items
                .filter((i) => i.action)
                .map((i) => (
                  <Command.Item
                    key={i.id}
                    value={i.label}
                    onSelect={async () => {
                      onOpenChange(false);
                      if (i.action) await i.action();
                    }}
                    className="flex cursor-default items-center justify-between rounded-md px-2 py-1.5 text-sm aria-selected:bg-bg-panelAlt"
                  >
                    <span className="flex items-center gap-2">
                      {i.Icon && <i.Icon className="size-3.5 text-fg-dim" />}
                      {i.label}
                    </span>
                    {i.hint && <span className="text-2xs text-fg-muted">{i.hint}</span>}
                  </Command.Item>
                ))}
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
