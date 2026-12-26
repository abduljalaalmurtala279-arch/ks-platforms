export const roleKeys = [
  'platform_super_admin',
  'school_proprietor',
  'management',
  'principal',
  'vice_principal',
  'bursar_accountant',
  'teacher',
  'administrative_staff',
  'student',
] as const

export type RoleKey = (typeof roleKeys)[number]

export const permissionKeys = [
  'platform.schools.manage',
  'platform.subscriptions.manage',
  'platform.reports.read',
  'platform.audit.read',
  'school.dashboard.read',
  'school.roles.manage',
  'school.settings.manage',
  'students.read',
  'students.manage',
  'students.read_assigned',
  'staff.read',
  'staff.manage',
  'academics.read',
  'academics.manage',
  'academics.read_assigned',
  'assignments.read_assigned',
  'assignments.manage_assigned',
  'results.read_published',
  'results.enter_assigned',
  'results.review',
  'results.approve',
  'results.publish',
  'finance.read',
  'finance.manage',
  'announcements.read',
  'announcements.manage',
  'resources.read',
  'resources.manage',
  'reports.read',
  'student.profile.read_self',
  'student.profile.update_self',
] as const

export type PermissionKey = (typeof permissionKeys)[number]

export type PermissionGrant = {
  role: RoleKey
  permission: PermissionKey
  allowed: boolean
}

/**
 * Fail-closed access check. School-specific role grants must come from the
 * database; the browser never treats a role label alone as authorization.
 */
export function hasPermission(
  role: RoleKey,
  permission: PermissionKey,
  grants: PermissionGrant[],
): boolean {
  if (role === 'platform_super_admin') {
    return permission.startsWith('platform.')
  }

  const matching = grants.filter((grant) => grant.role === role && grant.permission === permission)
  if (matching.length === 0) return false
  return matching[matching.length - 1].allowed
}

export function canOpenSchoolWorkspace(role: RoleKey): boolean {
  return role !== 'platform_super_admin' && role !== 'student'
}
