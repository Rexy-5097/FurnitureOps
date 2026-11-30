import { describe, expect, it } from 'vitest';
import { can, isRole, LAB_ROLE_COOKIE, roleFromRequest } from './auth';
import { isProtectedPath, safeNextPath } from '@/lib/protected-paths';

describe('role-based access control', () => {
  it.each([
    ['guest', ['view'], ['create', 'edit', 'delete', 'reset']],
    ['staff', ['view', 'create', 'edit'], ['delete', 'reset']],
    ['admin', ['view', 'create', 'edit', 'delete', 'reset'], []],
  ] as const)('%s', (role, allowed, denied) => {
    allowed.forEach((p) => expect(can(role, p)).toBe(true));
    denied.forEach((p) => expect(can(role, p)).toBe(false));
  });

  it('treats a missing role as guest', () => {
    expect(can(null, 'view')).toBe(true);
    expect(can(undefined, 'create')).toBe(false);
  });

  it('reads the role from the request cookie and ignores forged values', () => {
    const req = (cookie: string) => new Request('http://x', { headers: { cookie } });
    expect(roleFromRequest(req(`a=1; ${LAB_ROLE_COOKIE}=admin`))).toBe('admin');
    expect(roleFromRequest(req(`${LAB_ROLE_COOKIE}=superuser`))).toBe('guest');
    expect(roleFromRequest(req(''))).toBe('guest');
    expect(isRole('staff')).toBe(true);
  });
});

describe('protected routes', () => {
  it('protects the dashboard and admin pages only', () => {
    expect(isProtectedPath('/dashboard')).toBe(true);
    expect(isProtectedPath('/admin/audit')).toBe(true);
    expect(isProtectedPath('/administrator')).toBe(false);
    expect(isProtectedPath('/shop')).toBe(false);
  });

  it('only redirects to same-site paths after sign-in', () => {
    expect(safeNextPath('/admin')).toBe('/admin');
    expect(safeNextPath('//evil.example')).toBe('/dashboard');
    expect(safeNextPath('/\\evil.example')).toBe('/dashboard');
    expect(safeNextPath('https://evil.example')).toBe('/dashboard');
    expect(safeNextPath(null)).toBe('/dashboard');
  });
});
