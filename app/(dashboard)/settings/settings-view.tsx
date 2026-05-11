'use client';

import { useMemo, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ProviderRow {
  id: string;
  displayName: string;
  available: boolean;
  models: string[];
}
interface TemplateRow {
  id: string;
  displayName: string;
  shortDescription: string;
  allowedTools: string[];
  artifactTypes: string[];
  maxToolCalls: number;
  defaultBudgetUsd: number;
  requiresApproval: boolean;
}
interface ToolRow {
  name: string;
  description: string;
  category: string;
  permission: string;
  costEstimateUsd: number;
  timeoutMs: number;
  schema: Record<string, unknown>;
  sideEffects: string[];
}

interface Props {
  role: string;
  defaults: { providerId: string; modelName: string };
  providers: ProviderRow[];
  templates: TemplateRow[];
  tools: ToolRow[];
}

export function SettingsView({ role, defaults, providers, templates, tools }: Props) {
  return (
    <div className="flex h-full flex-col overflow-y-auto scroll-area-thin">
      <div className="border-b border-line p-4">
        <div className="font-mono text-2xs uppercase tracking-[0.18em] text-fg-muted">settings</div>
        <h1 className="mt-1 text-base font-medium tracking-tight">Workspace settings</h1>
        <p className="mt-1 text-xs text-fg-dim">
          Inspect model providers, agent templates, tool registry, and your account permissions.
        </p>
      </div>
      <div className="p-4">
        <Tabs defaultValue="providers">
          <TabsList>
            <TabsTrigger value="providers">Model providers</TabsTrigger>
            <TabsTrigger value="templates">Agent templates</TabsTrigger>
            <TabsTrigger value="tools">Tool registry</TabsTrigger>
            <TabsTrigger value="account">Account</TabsTrigger>
          </TabsList>
          <TabsContent value="providers">
            <ProvidersPanel providers={providers} defaults={defaults} />
          </TabsContent>
          <TabsContent value="templates">
            <TemplatesPanel templates={templates} providers={providers} defaults={defaults} />
          </TabsContent>
          <TabsContent value="tools">
            <ToolsPanel tools={tools} />
          </TabsContent>
          <TabsContent value="account">
            <AccountPanel role={role} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function ProvidersPanel({ providers, defaults }: { providers: ProviderRow[]; defaults: Props['defaults'] }) {
  return (
    <section className="grid grid-cols-12 gap-3">
      <div className="col-span-12 panel border-line bg-bg-panel p-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xs font-medium text-fg">Defaults</h2>
          <span className="font-mono text-2xs text-fg-muted">
            DEFAULT_MODEL_PROVIDER · DEFAULT_MODEL_NAME
          </span>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-line bg-bg p-2.5">
            <div className="text-2xs uppercase tracking-wide text-fg-muted">Default provider</div>
            <div className="mt-1 font-mono text-sm text-fg">{defaults.providerId}</div>
          </div>
          <div className="rounded-md border border-line bg-bg p-2.5">
            <div className="text-2xs uppercase tracking-wide text-fg-muted">Default model</div>
            <div className="mt-1 font-mono text-sm text-fg">{defaults.modelName}</div>
          </div>
        </div>
        <p className="mt-2 text-2xs text-fg-muted">
          Update via <code className="font-mono text-2xs text-fg">.env</code>. Per-agent overrides supported through the
          template settings below.
        </p>
      </div>
      <div className="col-span-12 panel border-line bg-bg-panel p-3">
        <h2 className="text-xs font-medium text-fg">Available providers</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => (
            <div key={p.id} className="rounded-md border border-line bg-bg p-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-fg">{p.displayName}</div>
                <Badge variant={p.available ? 'green' : 'muted'} className="text-2xs">
                  {p.available ? 'available' : 'no key'}
                </Badge>
              </div>
              <div className="mt-1 font-mono text-2xs text-fg-muted">{p.id}</div>
              <ul className="mt-2 space-y-0.5 font-mono text-2xs text-fg-dim">
                {p.models.map((m) => (
                  <li key={m}>· {m}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TemplatesPanel({
  templates,
  providers,
  defaults,
}: {
  templates: TemplateRow[];
  providers: ProviderRow[];
  defaults: Props['defaults'];
}) {
  const [overrides, setOverrides] = useState<Record<string, { providerId: string; modelName: string }>>({});
  return (
    <section className="space-y-3">
      <div className="panel border-line bg-bg-panel p-3">
        <div className="text-xs font-medium text-fg">Per-agent provider overrides</div>
        <p className="mt-1 text-2xs text-fg-muted">
          Choose a provider/model per agent template. Overrides are kept in this browser session.
        </p>
      </div>
      <div className="space-y-2">
        {templates.map((t) => {
          const o = overrides[t.id] ?? { providerId: defaults.providerId, modelName: defaults.modelName };
          const provider = providers.find((p) => p.id === o.providerId) ?? providers[0];
          return (
            <div key={t.id} className="panel border-line bg-bg-panel p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-fg">{t.displayName}</div>
                  <div className="font-mono text-2xs text-fg-muted">{t.id}</div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    className="rounded-md border border-line bg-bg px-2 py-1 font-mono text-2xs text-fg"
                    value={o.providerId}
                    onChange={(e) =>
                      setOverrides((p) => ({
                        ...p,
                        [t.id]: { providerId: e.target.value, modelName: providers.find((x) => x.id === e.target.value)!.models[0] },
                      }))
                    }
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName}
                      </option>
                    ))}
                  </select>
                  <select
                    className="rounded-md border border-line bg-bg px-2 py-1 font-mono text-2xs text-fg"
                    value={o.modelName}
                    onChange={(e) =>
                      setOverrides((p) => ({ ...p, [t.id]: { ...o, modelName: e.target.value } }))
                    }
                  >
                    {provider.models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="mt-1 text-xs text-fg-dim">{t.shortDescription}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-2xs text-fg-muted">
                <span className="font-mono">tools: {t.allowedTools.length}</span>
                <span className="font-mono">·</span>
                <span className="font-mono">budget: ${t.defaultBudgetUsd.toFixed(2)}</span>
                <span className="font-mono">·</span>
                <span className="font-mono">max calls: {t.maxToolCalls}</span>
                <span className="font-mono">·</span>
                <span className="font-mono">artifacts: {t.artifactTypes.join(', ') || '—'}</span>
                {t.requiresApproval && (
                  <Badge variant="amber" className="text-2xs">
                    approval required
                  </Badge>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {t.allowedTools.map((tool) => (
                  <span
                    key={tool}
                    className="rounded-md border border-line bg-bg px-1.5 py-0.5 font-mono text-2xs text-fg-dim"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ToolsPanel({ tools }: { tools: ToolRow[] }) {
  const [filter, setFilter] = useState('');
  const [category, setCategory] = useState<'all' | string>('all');
  const [selected, setSelected] = useState<ToolRow | null>(tools[0] ?? null);
  const filtered = useMemo(() => {
    return tools.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!filter) return true;
      return (
        t.name.toLowerCase().includes(filter.toLowerCase()) ||
        t.description.toLowerCase().includes(filter.toLowerCase())
      );
    });
  }, [tools, filter, category]);
  return (
    <section className="grid grid-cols-12 gap-3">
      <aside className="col-span-12 lg:col-span-4 panel border-line bg-bg-panel p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="filter tools…"
            className="h-8 text-xs"
          />
          {['all', 'data', 'analysis', 'artifact', 'system'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'rounded-md border border-line px-2 py-0.5 font-mono text-2xs',
                category === c ? 'bg-fg text-bg' : 'text-fg-dim hover:bg-bg',
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <ScrollArea className="mt-2 h-[60vh]">
          <ul className="space-y-1">
            {filtered.map((t) => (
              <li key={t.name}>
                <button
                  type="button"
                  onClick={() => setSelected(t)}
                  className={cn(
                    'w-full rounded-md border px-2 py-1.5 text-left text-xs',
                    selected?.name === t.name
                      ? 'border-fg/40 bg-bg text-fg'
                      : 'border-line bg-bg-panel-alt text-fg-dim hover:bg-bg',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-2xs">{t.name}</span>
                    <Badge variant="outline" className="text-2xs">
                      {t.category}
                    </Badge>
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-2xs text-fg-muted">{t.description}</div>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="rounded-md border border-dashed border-line p-3 text-center text-2xs text-fg-muted">
                No tools match.
              </li>
            )}
          </ul>
        </ScrollArea>
      </aside>
      <div className="col-span-12 lg:col-span-8 panel border-line bg-bg-panel p-3">
        {selected ? (
          <div className="space-y-3">
            <div>
              <div className="font-mono text-2xs uppercase tracking-wide text-fg-muted">{selected.category}</div>
              <h2 className="mt-1 text-sm font-medium text-fg">{selected.name}</h2>
              <p className="mt-1 text-xs text-fg-dim">{selected.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-2xs sm:grid-cols-4">
              <KV k="permission" v={selected.permission} />
              <KV k="cost est" v={`$${selected.costEstimateUsd.toFixed(4)}`} />
              <KV k="timeout" v={`${selected.timeoutMs} ms`} />
              <KV k="side effects" v={selected.sideEffects.length ? selected.sideEffects.join(', ') : 'none'} />
            </div>
            <div>
              <div className="text-2xs uppercase tracking-wide text-fg-muted">Input schema</div>
              <pre className="mt-1 max-h-[40vh] overflow-auto rounded-md border border-line bg-bg p-2 font-mono text-2xs text-fg-dim">
                {JSON.stringify(selected.schema, null, 2)}
              </pre>
            </div>
          </div>
        ) : (
          <div className="text-2xs text-fg-muted">Select a tool to inspect.</div>
        )}
      </div>
    </section>
  );
}

function AccountPanel({ role }: { role: string }) {
  return (
    <section className="panel border-line bg-bg-panel p-3 text-xs">
      <div className="text-2xs uppercase tracking-wide text-fg-muted">Active session</div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <KV k="role" v={role} />
        <KV k="theme" v="dark · system" />
        <KV k="time zone" v={Intl.DateTimeFormat().resolvedOptions().timeZone} />
      </div>
      <div className="mt-3 text-2xs text-fg-muted">
        Roles: <span className="font-mono">admin</span>, <span className="font-mono">engineer</span>,{' '}
        <span className="font-mono">reviewer</span>, <span className="font-mono">viewer</span>. Approvals require
        reviewer or admin. RBAC is enforced both in the API and in tool execution.
      </div>
    </section>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md border border-line bg-bg p-2">
      <div className="text-2xs uppercase tracking-wide text-fg-muted">{k}</div>
      <div className="mt-0.5 font-mono text-xs text-fg break-words">{v}</div>
    </div>
  );
}
