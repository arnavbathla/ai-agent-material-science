import { requireSession } from '@/lib/auth/server';
import { listAvailableProviders, defaultProviderId, defaultModelName } from '@/lib/model-providers/registry';
import '@/lib/agent-runtime/templates';
import { listTemplates } from '@/lib/agent-runtime/templates/registry';
import '@/lib/tools';
import { listTools } from '@/lib/tools';
import { SettingsView } from './settings-view';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function SettingsPage() {
  const session = await requireSession();
  const [providers, templates, tools] = await Promise.all([
    listAvailableProviders(),
    Promise.resolve(
      listTemplates().map((t) => ({
        id: t.id,
        displayName: t.displayName,
        shortDescription: t.shortDescription,
        allowedTools: t.allowedTools,
        artifactTypes: t.artifactTypes,
        maxToolCalls: t.maxToolCalls,
        defaultBudgetUsd: t.defaultBudgetUsd,
        requiresApproval: t.requiresApproval,
      })),
    ),
    Promise.resolve(
      listTools().map((t) => ({
        name: t.name,
        description: t.description,
        category: t.category,
        permission: t.permission,
        costEstimateUsd: t.costEstimateUsd,
        timeoutMs: t.timeoutMs,
        schema: t.toJsonSchema(),
        sideEffects: t.sideEffects ?? [],
      })),
    ),
  ]);
  return (
    <SettingsView
      role={session.user.role}
      defaults={{ providerId: defaultProviderId(), modelName: defaultModelName() }}
      providers={providers}
      templates={templates}
      tools={tools}
    />
  );
}
