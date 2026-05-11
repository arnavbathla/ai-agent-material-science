'use client';

import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusPill } from '@/components/mission/status-pill';
import { artifactTypeLabel } from '@/components/mission/agent-icon';
import { formatRelativeTime } from '@/lib/utils';
import { toast } from 'sonner';

const SimpleMarkdown = dynamic(() => import('@/components/artifacts/markdown'), { ssr: false });

export function ArtifactView({ initial, canApprove }: { initial: any; canApprove: boolean }) {
  const router = useRouter();
  const pending = initial.approvals?.[0]?.status === 'pending';

  function downloadMarkdown() {
    const blob = new Blob([initial.contentMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${initial.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Markdown downloaded');
  }

  async function decide(action: 'approve' | 'reject' | 'request-revision') {
    const r = await fetch(`/api/artifacts/${initial.id}/${action}`, { method: 'POST' });
    if (r.ok) {
      toast.success(action === 'approve' ? 'Approved' : action === 'reject' ? 'Rejected' : 'Revision requested');
      router.refresh();
    } else {
      toast.error('Forbidden');
    }
  }

  return (
    <div className="grid w-full grid-cols-12 gap-3 p-3">
      <div className="col-span-12 flex flex-col gap-3 lg:col-span-9">
        <div className="panel border-line bg-bg-panel p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-2xs uppercase tracking-wide text-fg-muted">
                <FileText className="size-3.5" />
                {artifactTypeLabel(initial.type)}
              </div>
              <h1 className="mt-1 text-base font-medium tracking-tight">{initial.title}</h1>
              <div className="mt-1 text-2xs text-fg-muted">
                v{initial.version} · {formatRelativeTime(initial.createdAt)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill status={initial.status} />
              <Button size="sm" variant="ghost" className="text-xs" onClick={downloadMarkdown}>
                <Download className="size-3.5" /> Markdown
              </Button>
            </div>
          </div>
          {pending && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="green" disabled={!canApprove} onClick={() => decide('approve')}>
                Approve
              </Button>
              <Button size="sm" variant="destructive" disabled={!canApprove} onClick={() => decide('reject')}>
                Reject
              </Button>
              <Button size="sm" variant="amber" disabled={!canApprove} onClick={() => decide('request-revision')}>
                Request revision
              </Button>
              {!canApprove && (
                <span className="text-2xs text-fg-muted self-center">
                  Reviewer or admin role required.
                </span>
              )}
            </div>
          )}
        </div>

        <div className="panel border-line bg-bg-panel">
          <Tabs defaultValue="markdown" className="flex flex-col">
            <TabsList className="px-3">
              <TabsTrigger value="markdown">Summary</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
              <TabsTrigger value="approvals">Approvals</TabsTrigger>
            </TabsList>
            <TabsContent value="markdown" className="mt-0">
              <ScrollArea className="h-[68vh]">
                <article className="prose prose-invert max-w-none px-5 py-4 text-xs leading-relaxed [&_h1]:text-base [&_h2]:text-sm [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-xs [&_h3]:mt-3 [&_h3]:mb-1 [&_table]:my-2 [&_table]:text-xs [&_th]:text-2xs [&_th]:uppercase [&_th]:tracking-wide [&_td]:py-1 [&_td]:px-1.5 [&_th]:py-1 [&_th]:px-1.5 [&_th]:border-b [&_th]:border-line [&_td]:border-b [&_td]:border-line/50 [&_pre]:text-2xs [&_code]:text-2xs [&_p]:my-1.5 [&_ul]:my-1.5 [&_ol]:my-1.5 [&_li]:my-0.5">
                  <SimpleMarkdown source={initial.contentMarkdown} />
                </article>
              </ScrollArea>
            </TabsContent>
            <TabsContent value="json" className="mt-0">
              <ScrollArea className="h-[68vh]">
                <pre className="m-3 max-h-none overflow-auto rounded-md border border-line bg-bg p-3 font-mono text-2xs text-fg-dim">
                  {JSON.stringify(initial.contentJson, null, 2)}
                </pre>
              </ScrollArea>
            </TabsContent>
            <TabsContent value="approvals" className="mt-0 px-3 pb-3">
              <ul className="mt-2 space-y-1.5">
                {initial.approvals.length === 0 && (
                  <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                    No approvals requested.
                  </li>
                )}
                {initial.approvals.map((ap: any) => (
                  <li key={ap.id} className="rounded-md border border-line bg-bg p-2 text-xs">
                    <div className="flex items-center justify-between">
                      <StatusPill status={ap.status} />
                      <span className="font-mono text-2xs text-fg-muted">
                        {formatRelativeTime(ap.updatedAt)}
                      </span>
                    </div>
                    {ap.reviewer && (
                      <div className="mt-1 text-2xs text-fg-dim">Reviewed by {ap.reviewer.name}</div>
                    )}
                    {ap.decisionNote && (
                      <div className="mt-1 whitespace-pre-wrap text-2xs text-fg-dim">{ap.decisionNote}</div>
                    )}
                  </li>
                ))}
              </ul>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <aside className="col-span-12 lg:col-span-3 flex flex-col gap-3">
        <div className="panel border-line bg-bg-panel p-3 text-xs">
          <div className="text-2xs uppercase tracking-wide text-fg-muted">Provenance</div>
          <div className="mt-2 space-y-2">
            <div>
              <div className="text-2xs text-fg-muted">Mission</div>
              <a className="text-fg hover:underline" href={`/missions/${initial.missionId}`}>
                {initial.mission.title}
              </a>
            </div>
            <div>
              <div className="text-2xs text-fg-muted">Project</div>
              <div className="text-fg">{initial.mission.project.name}</div>
            </div>
            {initial.agentRun && (
              <div>
                <div className="text-2xs text-fg-muted">Created by agent</div>
                <a className="text-fg hover:underline" href={`/agents/${initial.agentRun.id}`}>
                  {initial.agentRun.title}
                </a>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
