import { cn } from '@/lib/utils';

const map: Record<string, { label: string; cls: string }> = {
  // mission
  draft: { label: 'Draft', cls: 'border-line text-fg-dim bg-bg-panel' },
  running: { label: 'Running', cls: 'border-accent-amber/40 text-accent-amber bg-accent-amber/10' },
  waiting_review: { label: 'Ready for review', cls: 'border-accent-blue/40 text-accent-blue bg-accent-blue/10' },
  waiting_approval: { label: 'Waiting approval', cls: 'border-accent-blue/40 text-accent-blue bg-accent-blue/10' },
  completed: { label: 'Completed', cls: 'border-accent-green/40 text-accent-green bg-accent-green/10' },
  failed: { label: 'Failed', cls: 'border-accent-red/40 text-accent-red bg-accent-red/10' },
  cancelled: { label: 'Cancelled', cls: 'border-line text-fg-muted bg-bg-panel' },
  // agent
  queued: { label: 'Queued', cls: 'border-line text-fg-dim bg-bg-panel' },
  planning: { label: 'Planning', cls: 'border-accent-amber/40 text-accent-amber bg-accent-amber/10' },
  // artifact
  ready_for_review: { label: 'Ready for review', cls: 'border-accent-blue/40 text-accent-blue bg-accent-blue/10' },
  approved: { label: 'Approved', cls: 'border-accent-green/40 text-accent-green bg-accent-green/10' },
  rejected: { label: 'Rejected', cls: 'border-accent-red/40 text-accent-red bg-accent-red/10' },
  archived: { label: 'Archived', cls: 'border-line text-fg-muted bg-bg-panel' },
  // approval
  pending: { label: 'Pending', cls: 'border-accent-amber/40 text-accent-amber bg-accent-amber/10' },
  revision_requested: { label: 'Revision requested', cls: 'border-accent-amber/40 text-accent-amber bg-accent-amber/10' },
};

const ANIMATED = new Set(['running', 'planning']);

export function StatusPill({ status, withDot = true, className }: { status: string; withDot?: boolean; className?: string }) {
  const m = map[status] ?? { label: status, cls: 'border-line text-fg-dim bg-bg-panel' };
  const animated = ANIMATED.has(status);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-2xs font-medium uppercase tracking-wide',
        m.cls,
        className,
      )}
    >
      {withDot && (
        <span
          className={cn(
            'inline-block h-1.5 w-1.5 rounded-full',
            status === 'running' || status === 'planning'
              ? 'bg-accent-amber'
              : status === 'completed' || status === 'approved'
                ? 'bg-accent-green'
                : status === 'failed' || status === 'rejected'
                  ? 'bg-accent-red'
                  : status === 'waiting_review' || status === 'waiting_approval' || status === 'ready_for_review'
                    ? 'bg-accent-blue'
                    : 'bg-fg-muted',
            animated && 'animate-pulse',
          )}
        />
      )}
      {m.label}
    </span>
  );
}
