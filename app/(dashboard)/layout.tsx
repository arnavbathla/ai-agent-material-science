import { requireSession } from '@/lib/auth/server';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { prisma } from '@/lib/db/prisma';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const project = await prisma.project.findFirst({
    where: { organizationId: session.user.organizationId },
    orderBy: { createdAt: 'asc' },
    select: { name: true },
  });
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-fg">
      <Sidebar
        orgName={session.user.organizationName ?? 'Organization'}
        projectName={project?.name ?? null}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={{
            name: session.user.name,
            email: session.user.email,
            role: session.user.role,
          }}
        />
        <div className="flex-1 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}
