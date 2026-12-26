import { workspaceItems, type Workspace } from '../app/navigation'
import type { RoleKey } from '../lib/access'
import { demoMode } from '../lib/supabase'
import { demoRoleCan } from '../lib/demoOperations'
import { Icon } from './Icon'

type Props = { workspace: Workspace; pathname: string; onNavigate: (path: string) => void; schoolName: string; displayName: string; role: RoleKey; permissions: string[]; schoolLogoUrl?: string | null; open: boolean; onClose: () => void }

export function Sidebar({ workspace, pathname, onNavigate, schoolName, displayName, role, permissions, schoolLogoUrl, open, onClose }: Props) {
  const brandTitle = workspace === 'platform' ? 'Platform console' : workspace === 'student' ? 'Student portal' : 'School workspace'
  const permissionByKey: Record<string, string[]> = {
    dashboard: ['school.dashboard.read'], students: ['students.read','students.read_assigned','students.manage'], staff: ['staff.read','staff.manage'],
    classes: ['academics.read','academics.manage'], subjects: ['academics.read','academics.manage'], sessions: ['academics.read','academics.manage'], 'teacher-assignments': ['academics.read','academics.manage'],
    assignments: ['assignments.read_assigned','assignments.manage_assigned'], finance: ['finance.read','finance.manage'], results: ['results.read_published','results.enter_assigned','results.review','results.approve','results.publish'],
    announcements: ['announcements.read','announcements.manage'], resources: ['resources.read','resources.manage'], reports: ['reports.read'], roles: ['school.roles.manage'], settings: ['school.settings.manage'],
  }
  const can = (permission: string) => demoMode ? demoRoleCan(role, permission) : permissions.includes(permission)
  const items = workspaceItems[workspace].filter((item) => {
    if (workspace !== 'school') return true
    if (item.key === 'students' && !demoMode) return can('students.read') || can('students.manage')
    return (permissionByKey[item.key] ?? []).some(can)
  })
  return (
    <>
      {open && <button className="sidebar-scrim" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="Main navigation">
        <button className="side-brand" onClick={() => onNavigate(workspaceItems[workspace][0].path)}>
          <span className="brand-mark">{workspace !== 'platform' && schoolLogoUrl ? <img src={schoolLogoUrl} alt={`${schoolName} logo`} /> : 'KS'}</span>
          <span className="brand-title"><strong>KS</strong><small>{brandTitle}</small></span>
        </button>
        <div className="school-switcher">
          <div className="school-avatar">{workspace === 'platform' ? 'K' : schoolName.slice(0, 1).toUpperCase()}</div>
          <div className="school-switcher-copy"><strong>{workspace === 'platform' ? 'KS Platform' : schoolName}</strong><small>{workspace === 'student' ? 'Student access' : workspace === 'platform' ? 'Platform administration' : 'School administration'}</small></div>
          <Icon name="chevron" size={15} />
        </div>
        <nav className="side-nav">
          {items.map((item, index) => (
            <div key={item.key}>
              {item.group && <div className="nav-group-label">{item.group}</div>}
              {!item.group && index === 0 && <div className="nav-group-spacer" />}
              <button className={`nav-item nav-${item.key} ${pathname === item.path ? 'nav-item-active' : ''}`} data-module={item.key} onClick={() => { onNavigate(item.path); onClose() }} aria-current={pathname === item.path ? 'page' : undefined}>
                <Icon name={item.icon} size={17} /><span>{item.label}</span>
                {item.key === 'results' && workspace === 'school' && <span className="nav-dot" aria-label="Results module" />}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a className="sidebar-help" href="https://wa.me/2349014790093" target="_blank" rel="noreferrer"><span className="help-orb">?</span><div><strong>Need a hand?</strong><small>Contact KS Core support</small></div><Icon name="arrow" size={15} /></a>
          <div className="sidebar-user"><div className="user-avatar">{displayName.trim().split(/\s+/).slice(0,2).map((part) => part[0]).join('').toUpperCase()}</div><div className="user-copy"><strong>{displayName}</strong><small>{role.replaceAll('_',' ')}</small></div><button className="more-button" aria-label="Account options"><Icon name="more" size={17} /></button></div>
        </div>
      </aside>
    </>
  )
}
