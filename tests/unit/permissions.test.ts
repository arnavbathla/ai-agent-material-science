import { describe, expect, it } from 'vitest';
import { hasPermission, permissionsForRole } from '@/lib/permissions';

describe('permissions', () => {
  it('engineers can launch and cancel missions but not approve artifacts', () => {
    expect(hasPermission('engineer', 'mission:create')).toBe(true);
    expect(hasPermission('engineer', 'mission:cancel')).toBe(true);
    expect(hasPermission('engineer', 'artifact:approve')).toBe(false);
  });
  it('reviewers can approve but not launch missions', () => {
    expect(hasPermission('reviewer', 'artifact:approve')).toBe(true);
    expect(hasPermission('reviewer', 'mission:create')).toBe(false);
  });
  it('viewers can only read', () => {
    expect(hasPermission('viewer', 'data:read')).toBe(true);
    expect(hasPermission('viewer', 'data:write')).toBe(false);
    expect(hasPermission('viewer', 'mission:create')).toBe(false);
  });
  it('admins have everything', () => {
    const all = permissionsForRole('admin');
    expect(all).toContain('org:admin');
    expect(all).toContain('artifact:approve');
    expect(all).toContain('mission:create');
  });
});
