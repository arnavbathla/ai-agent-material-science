import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';
import { Toaster } from '@/components/ui/toaster';
import { Providers } from './providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Materials Mission Control',
  description:
    'Long-horizon AI agent workspace for materials scale-up, battery electrode yield, process optimization, and qualification.',
  applicationName: 'Materials Mission Control',
  authors: [{ name: 'Materials Mission Control' }],
  creator: 'Materials Mission Control',
  themeColor: '#0B0B0B',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn('dark', inter.variable, jetbrains.variable)}>
      <body className="min-h-screen bg-bg text-fg antialiased">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
