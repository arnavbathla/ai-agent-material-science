import type { UserRole } from '@prisma/client';

export type Permission =
  | 'mission:create'
  | 'mission:cancel'
  | 'mission:read'
  | 'agent:cancel'
  | 'agent:pause'
  | 'agent:resume'
  | 'agent:read'
  | 'artifact:create'
  | 'artifact:read'
  | 'artifact:approve'
  | 'artifact:reject'
  | 'artifact:request_revision'
  | 'tool:run'
  | 'tool:run:dangerous'
  | 'data:read'
  | 'data:write'
  | 'csv:import'
  | 'settings:read'
  | 'settings:write'
  | 'org:admin';

const ROLE_PERMS: Record<UserRole, Permission[]> = {
  admin: [
    'mission:create',
    'mission:cancel',
    'mission:read',
    'agent:cancel',
    'agent:pause',
    'agent:resume',
    'agent:read',
    'artifact:create',
    'artifact:read',
    'artifact:approve',
    'artifact:reject',
    'artifact:request_revision',
    'tool:run',
    'tool:run:dangerous',
    'data:read',
    'data:write',
    'csv:import',
    'settings:read',
    'settings:write',
    'org:admin',
  ],
  engineer: [
    'mission:create',
    'mission:cancel',
    'mission:read',
    'agent:cancel',
    'agent:pause',
    'agent:resume',
    'agent:read',
    'artifact:create',
    'artifact:read',
    'tool:run',
    'data:read',
    'data:write',
    'csv:import',
    'settings:read',
  ],
  reviewer: [
    'mission:read',
    'agent:read',
    'artifact:read',
    'artifact:approve',
    'artifact:reject',
    'artifact:request_revision',
    'data:read',
    'settings:read',
  ],
  viewer: ['mission:read', 'agent:read', 'artifact:read', 'data:read'],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMS[role]?.includes(permission) ?? false;
}

export function assertPermission(role: UserRole, permission: Permission) {
  if (!hasPermission(role, permission)) {
    const err = new Error(`Forbidden: role '${role}' lacks permission '${permission}'`);
    (err as any).status = 403;
    throw err;
  }
}

export function permissionsForRole(role: UserRole): Permission[] {
  return [...(ROLE_PERMS[role] ?? [])];
}
