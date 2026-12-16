import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ROLE_LABELS,
  SUPPORTED_ROLES,
  canAccessRoles,
  canRoleAccessPath,
  getDefaultRole,
  getRequesterRoleCopy,
  getWorkspacePath,
  isSupportedRole,
  normalizeRequestedPath,
  resolveActiveRole,
  resolvePostLoginPath,
  roleCodesFromUser,
  roleLabelFor,
  workspaceLabelFor,
} from '../src/utils/roleRouting.js';

const userWith = (...codes) => ({
  id: 'user-1',
  fullName: 'Test User',
  roles: codes.map((code) => ({ code, name: code })),
});

describe('supported role catalogue', () => {
  it('contains exactly the eight backend role codes', () => {
    assert.deepEqual([...SUPPORTED_ROLES].sort(), [
      'ADMIN_STAFF',
      'COORDINATOR',
      'INSTRUCTOR',
      'MANAGEMENT',
      'STUDENT',
      'SUPERVISOR',
      'SYSTEM_ADMIN',
      'TECHNICIAN',
    ]);
  });

  for (const role of SUPPORTED_ROLES) {
    it(`has labels and a workspace for ${role}`, () => {
      assert.equal(isSupportedRole(role), true);
      assert.notEqual(roleLabelFor(role), 'Unknown role');
      assert.notEqual(workspaceLabelFor(role), 'Workspace');
      assert.equal(ROLE_LABELS[role].length > 0, true);
    });
  }

  it('rejects unknown roles', () => {
    assert.equal(isSupportedRole('SUPER_USER'), false);
    assert.equal(isSupportedRole(undefined), false);
    assert.equal(roleLabelFor('SUPER_USER'), 'Unknown role');
  });
});

describe('role extraction from the authenticated profile', () => {
  it('accepts object and string roles, de-duplicates, and drops unknown codes', () => {
    const user = {
      roles: [{ code: 'STUDENT' }, 'STUDENT', { code: 'COORDINATOR' }, { code: 'SUPER_USER' }, null],
    };
    assert.deepEqual(roleCodesFromUser(user), ['STUDENT', 'COORDINATOR']);
  });

  it('returns no roles for anonymous or malformed users', () => {
    assert.deepEqual(roleCodesFromUser(null), []);
    assert.deepEqual(roleCodesFromUser({}), []);
    assert.equal(getDefaultRole(null), null);
  });
});

describe('post-login routing for all eight roles', () => {
  for (const role of SUPPORTED_ROLES) {
    it(`sends a single-role ${role} account to the workspace`, () => {
      assert.equal(resolvePostLoginPath(userWith(role)), '/workspace');
    });

    it(`honours an authorized requested path for ${role}`, () => {
      assert.equal(resolvePostLoginPath(userWith(role), { pathname: '/profile' }), '/profile');
      assert.equal(
        resolvePostLoginPath(userWith(role), { pathname: '/notifications' }),
        '/notifications'
      );
    });
  }

  it('routes a multi-role account to the workspace chooser', () => {
    assert.equal(resolvePostLoginPath(userWith('STUDENT', 'COORDINATOR')), '/choose-role');
  });

  it('routes accounts with no supported role to the unauthorized page', () => {
    assert.equal(resolvePostLoginPath(userWith('SUPER_USER')), '/unauthorized');
    assert.equal(resolvePostLoginPath(null), '/unauthorized');
  });

  it('does not return to the login page or an unsafe external path', () => {
    assert.equal(resolvePostLoginPath(userWith('STUDENT'), { pathname: '/login' }), '/workspace');
    assert.equal(resolvePostLoginPath(userWith('STUDENT'), '//evil.example'), '/workspace');
    assert.equal(normalizeRequestedPath('https://evil.example'), null);
  });

  it('ignores an admin path requested by a non-admin role', () => {
    assert.equal(
      resolvePostLoginPath(userWith('STUDENT'), { pathname: '/workspace/users' }),
      '/workspace'
    );
    assert.equal(
      resolvePostLoginPath(userWith('SYSTEM_ADMIN'), { pathname: '/workspace/users' }),
      '/workspace/users'
    );
  });
});

describe('refresh restoration', () => {
  it('keeps a saved role that is still assigned', () => {
    const user = userWith('STUDENT', 'COORDINATOR');
    assert.equal(resolveActiveRole(user, 'COORDINATOR'), 'COORDINATOR');
  });

  it('falls back to the primary role when the saved role is stale or unsupported', () => {
    const user = userWith('STUDENT', 'COORDINATOR');
    assert.equal(resolveActiveRole(user, 'SYSTEM_ADMIN'), 'STUDENT');
    assert.equal(resolveActiveRole(user, null), 'STUDENT');
  });

  it('never resolves a role for an account with no supported role', () => {
    assert.equal(resolveActiveRole(userWith('SUPER_USER'), 'SYSTEM_ADMIN'), null);
  });
});

describe('route protection', () => {
  it('allows every role into the shared workspace and account pages', () => {
    for (const role of SUPPORTED_ROLES) {
      assert.equal(canRoleAccessPath(role, '/workspace'), true, `${role} workspace`);
      assert.equal(canRoleAccessPath(role, '/profile'), true, `${role} profile`);
      assert.equal(canRoleAccessPath(role, '/notifications'), true, `${role} notifications`);
    }
  });

  it('restricts administrative workspace routes to SYSTEM_ADMIN', () => {
    for (const role of SUPPORTED_ROLES) {
      assert.equal(
        canRoleAccessPath(role, '/workspace/users'),
        role === 'SYSTEM_ADMIN',
        `${role} admin users`
      );
      assert.equal(
        canRoleAccessPath(role, '/workspace/audit-logs'),
        role === 'SYSTEM_ADMIN',
        `${role} audit logs`
      );
    }
  });

  it('enforces allowed role sets for guarded routes', () => {
    const adminOnly = ['SYSTEM_ADMIN'];
    for (const role of SUPPORTED_ROLES) {
      assert.equal(
        canAccessRoles(userWith(role), adminOnly, null),
        role === 'SYSTEM_ADMIN',
        `${role} admin guard`
      );
    }
  });

  it('rejects a guarded route when the selected workspace is a different role', () => {
    const multiRole = userWith('STUDENT', 'SYSTEM_ADMIN');
    assert.equal(canAccessRoles(multiRole, ['SYSTEM_ADMIN'], null), true);
    assert.equal(canAccessRoles(multiRole, ['SYSTEM_ADMIN'], 'SYSTEM_ADMIN'), true);
    assert.equal(canAccessRoles(multiRole, ['SYSTEM_ADMIN'], 'STUDENT'), false);
  });

  it('denies guarded routes to users without supported roles', () => {
    assert.equal(canAccessRoles(userWith('SUPER_USER'), ['SYSTEM_ADMIN'], null), false);
    assert.equal(canAccessRoles(null, ['STUDENT'], null), false);
  });
});

describe('workspace return destination', () => {
  it('returns /workspace for single-role accounts across all eight roles', () => {
    for (const role of SUPPORTED_ROLES) {
      assert.equal(getWorkspacePath(userWith(role), role), '/workspace');
      assert.equal(getWorkspacePath(userWith(role), null), '/workspace');
    }
  });

  it('returns /choose-role for multi-role accounts without an active role and /workspace once selected', () => {
    const multiRole = userWith('STUDENT', 'COORDINATOR');
    assert.equal(getWorkspacePath(multiRole, null), '/choose-role');
    assert.equal(getWorkspacePath(multiRole, 'COORDINATOR'), '/workspace');
  });

  it('returns /unauthorized when no supported role is assigned', () => {
    assert.equal(getWorkspacePath(userWith('SUPER_USER'), null), '/unauthorized');
    assert.equal(getWorkspacePath(null, null), '/unauthorized');
  });
});

describe('requester role copy', () => {
  it('provides distinct role-tailored headers for STUDENT, INSTRUCTOR, and ADMIN_STAFF', () => {
    const student = getRequesterRoleCopy('STUDENT');
    const instructor = getRequesterRoleCopy('INSTRUCTOR');
    const adminStaff = getRequesterRoleCopy('ADMIN_STAFF');

    assert.equal(student.bannerEyebrow, 'Student services');
    assert.equal(instructor.bannerEyebrow, 'Instructor services');
    assert.equal(adminStaff.bannerEyebrow, 'Administrative staff services');
    assert.notEqual(instructor.layoutTitle, student.layoutTitle);
    assert.notEqual(adminStaff.layoutTitle, student.layoutTitle);
    assert.notEqual(instructor.layoutTitle, adminStaff.layoutTitle);
  });

  it('falls back safely to student copy for unknown roles', () => {
    assert.equal(getRequesterRoleCopy(undefined).bannerEyebrow, 'Student services');
  });
});
