import type { RoleKey } from '../lib/access'

export type Workspace = 'platform' | 'school' | 'student'
export type NavItem = { key: string; label: string; icon: string; path: string; group?: string }

export const workspaceForRole = (role: RoleKey): Workspace => {
  if (role === 'platform_super_admin') return 'platform'
  if (role === 'student') return 'student'
  return 'school'
}

export const workspaceItems: Record<Workspace, NavItem[]> = {
  platform: [
    { key: 'dashboard', label: 'Overview', icon: 'grid', path: '/platform' },
    { key: 'schools', label: 'Schools', icon: 'school', path: '/platform/schools', group: 'PLATFORM' },
    { key: 'subscriptions', label: 'Subscriptions', icon: 'credit-card', path: '/platform/subscriptions' },
    { key: 'payments', label: 'Payments', icon: 'receipt', path: '/platform/payments' },
    { key: 'reviews', label: 'School reviews', icon: 'chat', path: '/platform/reviews', group: 'COMMUNITY' },
    { key: 'reports', label: 'Reports', icon: 'chart', path: '/platform/reports', group: 'INSIGHTS' },
    { key: 'audit', label: 'Audit log', icon: 'history', path: '/platform/audit' },
    { key: 'design', label: 'Design settings', icon: 'settings', path: '/platform/design', group: 'CONFIGURATION' },
  ],
  school: [
    { key: 'dashboard', label: 'Dashboard', icon: 'grid', path: '/school' },
    { key: 'students', label: 'Students', icon: 'users', path: '/school/students', group: 'SCHOOL OPERATIONS' },
    { key: 'staff', label: 'Staff & teachers', icon: 'briefcase', path: '/school/staff' },
    { key: 'classes', label: 'Classes & arms', icon: 'school', path: '/school/classes' },
    { key: 'subjects', label: 'Subjects', icon: 'book', path: '/school/subjects' },
    { key: 'sessions', label: 'Sessions & terms', icon: 'calendar', path: '/school/sessions' },
    { key: 'teacher-assignments', label: 'Teacher assignments', icon: 'clipboard', path: '/school/teacher-assignments' },
    { key: 'assignments', label: 'Assignments', icon: 'tasks', path: '/school/assignments' },
    { key: 'finance', label: 'Finance & fees', icon: 'wallet', path: '/school/finance', group: 'SCHOOL SERVICES' },
    { key: 'results', label: 'Results management', icon: 'chart', path: '/school/results' },
    { key: 'announcements', label: 'Announcements', icon: 'megaphone', path: '/school/announcements' },
    { key: 'resources', label: 'Resources', icon: 'folder', path: '/school/resources' },
    { key: 'reports', label: 'Reports & analytics', icon: 'report', path: '/school/reports', group: 'ADMINISTRATION' },
    { key: 'roles', label: 'Roles & permissions', icon: 'lock', path: '/school/roles' },
    { key: 'settings', label: 'School settings', icon: 'settings', path: '/school/settings' },
  ],
  student: [
    { key: 'dashboard', label: 'My dashboard', icon: 'grid', path: '/portal' },
    { key: 'profile', label: 'My profile', icon: 'user', path: '/portal/profile', group: 'MY LEARNING' },
    { key: 'finance', label: 'My fees & payments', icon: 'wallet', path: '/portal/finance' },
    { key: 'subjects', label: 'My subjects', icon: 'book', path: '/portal/subjects' },
    { key: 'assignments', label: 'My assignments', icon: 'tasks', path: '/portal/assignments' },
    { key: 'results', label: 'My results', icon: 'chart', path: '/portal/results' },
    { key: 'resources', label: 'Resources', icon: 'folder', path: '/portal/resources' },
    { key: 'announcements', label: 'Announcements', icon: 'megaphone', path: '/portal/announcements' },
  ],
}

export const pageTitle = (workspace: Workspace, pathname: string): string => {
  const items = workspaceItems[workspace]
  return items.find((item) => item.path === pathname)?.label ?? items[0].label
}
