'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { LogOut, Search, Sparkles, User2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CommandPalette } from './command-palette';

export function Topbar({
  user,
}: {
  user: { name?: string | null; email?: string | null; role: string };
}) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  return (
    <header className="flex h-12 items-center justify-between border-b border-line bg-bg px-3">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setPaletteOpen(true)}
          className="flex h-8 items-center gap-2 rounded-md border border-line bg-bg-panel px-2.5 text-xs text-fg-dim transition-colors hover:bg-bg-panelAlt hover:text-fg"
        >
          <Search className="size-3.5" />
          <span>Search · jump · run</span>
          <kbd className="ml-2 rounded border border-line bg-bg px-1 font-mono text-2xs text-fg-muted">⌘K</kbd>
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" className="text-xs" asChild>
          <a href="/mission-control?demo=1">
            <Sparkles className="size-3.5 text-accent-amber" />
            Launch demo mission
          </a>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex h-8 items-center gap-2 rounded-md border border-line bg-bg-panel px-2 text-xs text-fg transition-colors hover:bg-bg-panelAlt">
              <User2 className="size-3.5 text-fg-dim" />
              <span className="font-medium">{user.name ?? user.email}</span>
              <span className="rounded border border-line px-1 font-mono text-2xs uppercase tracking-wide text-fg-muted">
                {user.role}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut({ callbackUrl: '/login' })}>
              <LogOut className="size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </header>
  );
}
