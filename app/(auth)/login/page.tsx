import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { LoginForm } from './login-form';

export const metadata = { title: 'Sign in — Materials Mission Control' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await auth();
  if (session) redirect('/mission-control');
  const sp = await searchParams;
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-bg p-6 text-fg">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative w-full max-w-md panel border-line bg-bg-panel p-7 shadow-2xl">
        <div className="mb-6 flex items-baseline justify-between">
          <div>
            <div className="font-mono text-2xs uppercase tracking-[0.2em] text-fg-muted">
              materials.mission-control
            </div>
            <h1 className="mt-2 text-lg font-medium tracking-tight">Sign in</h1>
            <p className="mt-1 text-xs text-fg-dim">
              Long-horizon AI agent workspace for materials scale-up.
            </p>
          </div>
        </div>
        <LoginForm next={sp.next ?? '/mission-control'} />
        <div className="mt-6 rounded-md border border-line bg-bg-panelAlt p-3 text-2xs text-fg-dim">
          <div className="font-mono uppercase tracking-wide text-fg-muted">Demo credentials</div>
          <div className="mt-1 font-mono text-fg-dim">
            demo@materials.ai · password123
          </div>
        </div>
      </div>
    </main>
  );
}
