import 'next-auth';
import 'next-auth/jwt';
import type { UserRole } from '@prisma/client';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: UserRole;
      organizationId: string;
      organizationName: string;
    };
  }

  interface User {
    role?: UserRole;
    organizationId?: string;
    organizationName?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    role?: UserRole;
    organizationId?: string;
    organizationName?: string;
  }
}
