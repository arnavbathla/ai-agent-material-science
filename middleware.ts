import NextAuth from 'next-auth';
import { edgeAuthConfig } from '@/lib/auth/edge-config';

export const { auth: middleware } = NextAuth(edgeAuthConfig);

export const config = {
  matcher: [
    // Protect everything except static assets, the root, and login
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|api/auth).*)',
  ],
};
