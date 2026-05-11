'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Beaker,
  ClipboardCheck,
  Database,
  GitBranch,
  Layers,
  LayoutDashboard,
  Settings,
  Sparkles,
  TestTube,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  hint?: string;
}

const ITEMS: NavItem[] = [
  { href: '/mission-control', label: 'Mission Control', Icon: LayoutDashboard },
  { href: '/missions', label: 'Missions', Icon: Sparkles },
  { href: '/agents', label: 'Agents', Icon: Activity },
  { href: '/data', label: 'Data', Icon: Database },
  { href: '/genealogy', label: 'Genealogy', Icon: GitBranch },
  { href: '/yield-war-room', label: 'Yield War Room', Icon: AlertTriangle },
  { href: '/experiments', label: 'Experiments', Icon: TestTube },
  { href: '/process-windows', label: 'Process Windows', Icon: Workflow },
  { href: '/qualification', label: 'Qualification', Icon: ClipboardCheck },
  { href: '/settings', label: 'Settings', Icon: Settings },
];

export function Sidebar({ orgName, projectName }: { orgName: string; projectName: string | null }) {
  const pathname = usePathname();
  return (
    <aside className="flex h-full w-[224px] shrink-0 flex-col border-r border-line bg-bg">
      <div className="border-b border-line px-3 py-3">
        <Link href="/mission-control" className="flex items-center gap-2 text-fg">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-bg-panel">
            <Layers className="size-3.5 text-fg" />
          </div>
          <div className="leading-none">
            <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">
              materials
            </div>
            <div className="text-[13px] font-medium tracking-tight text-fg">
              Mission Control
            </div>
          </div>
        </Link>
        <div className="mt-3 space-y-1.5">
          <div className="text-2xs uppercase tracking-wide text-fg-muted">Organization</div>
          <div className="truncate rounded-md border border-line bg-bg-panel px-2 py-1 text-xs text-fg">
            {orgName}
          </div>
          {projectName && (
            <>
              <div className="pt-1 text-2xs uppercase tracking-wide text-fg-muted">Project</div>
              <div className="truncate rounded-md border border-line bg-bg-panel px-2 py-1 text-xs text-fg">
                {projectName}
              </div>
            </>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-2 scroll-area-thin">
        <ul className="space-y-0.5">
          {ITEMS.map(({ href, label, Icon }) => {
            const active = href === '/mission-control'
              ? pathname === '/mission-control'
              : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] font-normal transition-colors',
                    active
                      ? 'bg-bg-panel text-fg'
                      : 'text-fg-dim hover:bg-bg-panel hover:text-fg',
                  )}
                >
                  <Icon className={cn('size-4 shrink-0', active ? 'text-fg' : 'text-fg-dim')} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="my-3 border-t border-line" />

        <div className="px-2 py-1 text-2xs uppercase tracking-wide text-fg-muted">Quick action</div>
        <Link
          href="/mission-control?demo=1"
          className="mx-1 mt-1 flex items-center gap-2 rounded-md border border-line bg-bg-panel px-2 py-1.5 text-[13px] text-fg-dim transition-colors hover:bg-bg-panelAlt hover:text-fg"
        >
          <Beaker className="size-4 text-accent-amber" />
          Launch demo mission
        </Link>
      </nav>

      <div className="border-t border-line p-3">
        <div className="font-mono text-2xs text-fg-muted">v0.1.0 · local-mock</div>
      </div>
    </aside>
  );
}
