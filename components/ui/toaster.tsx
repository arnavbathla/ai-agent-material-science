'use client';

import { Toaster as SonnerToaster } from 'sonner';

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      theme="dark"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-bg-panel group-[.toaster]:text-fg group-[.toaster]:border-line group-[.toaster]:shadow-2xl rounded-md text-xs',
          description: 'group-[.toast]:text-fg-dim',
          actionButton:
            'group-[.toast]:bg-fg group-[.toast]:text-bg group-[.toast]:rounded-md group-[.toast]:text-xs',
          cancelButton:
            'group-[.toast]:bg-bg-panelAlt group-[.toast]:text-fg-dim group-[.toast]:rounded-md group-[.toast]:text-xs',
          success: 'group-[.toast]:border-accent-green/50 group-[.toast]:text-fg',
          error: 'group-[.toast]:border-accent-red/50 group-[.toast]:text-fg',
        },
      }}
    />
  );
}
