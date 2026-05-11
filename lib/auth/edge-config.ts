import type { NextAuthConfig } from 'next-auth';

/**
 * Edge-safe NextAuth config used by middleware.ts. It must NOT import argon2,
 * Prisma, or any other Node-only dependency.
 */
export const edgeAuthConfig: NextAuthConfig = {
  trustHost: true,
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: '/login' },
  providers: [],
  callbacks: {
    async authorized({ auth, request }) {
      const url = new URL(request.url);
      const isLogin = url.pathname.startsWith('/login');
      const isApi = url.pathname.startsWith('/api');
      const isPublic =
        isLogin ||
        url.pathname === '/' ||
        url.pathname.startsWith('/_next') ||
        url.pathname.startsWith('/favicon');
      if (isApi) {
        const isAuthApi = url.pathname.startsWith('/api/auth');
        if (isAuthApi) return true;
        return !!auth;
      }
      if (isPublic) return true;
      return !!auth;
    },
  },
};
