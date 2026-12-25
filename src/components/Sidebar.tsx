import { workspaceItems, type Workspace } from '../app/navigation'
import { Icon } from './Icon'

type Props = { workspace: Workspace; pathname: string; onNavigate: (path: string) => void; schoolName: string; schoolLogoUrl?: string | null; open: boolean; onClose: () => void }

export function Sidebar({ workspace, pathname, onNavigate, schoolName, schoolLogoUrl, open, onClose }: Props) {
  const brandTitle = workspace === 'platform' ? 'Platform console' : workspace === 'student' ? 'Student portal' : 'School workspace'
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
          {workspaceItems[workspace].map((item, index) => (
            <div key={item.key}>
              {item.group && <div className="nav-group-label">{item.group}</div>}
              {!item.group && index === 0 && <div className="nav-group-spacer" />}
              <button className={`nav-item ${pathname === item.path ? 'nav-item-active' : ''}`} onClick={() => { onNavigate(item.path); onClose() }} aria-current={pathname === item.path ? 'page' : undefined}>
                <Icon name={item.icon} size={17} /><span>{item.label}</span>
                {item.key === 'results' && workspace === 'school' && <span className="nav-dot" aria-label="Results module" />}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><span className="help-orb">?</span><div><strong>Need a hand?</strong><small>Visit the help centre</small></div><Icon name="arrow" size={15} /></div>
          <div className="sidebar-user"><div className="user-avatar">{workspace === 'student' ? 'DL' : workspace === 'platform' ? 'KS' : 'SA'}</div><div className="user-copy"><strong>{workspace === 'student' ? 'Demo Learner' : workspace === 'platform' ? 'Platform Admin' : 'School Admin'}</strong><small>{workspace === 'student' ? 'Student' : workspace === 'platform' ? 'Super Admin' : 'Management'}</small></div><button className="more-button" aria-label="Account options"><Icon name="more" size={17} /></button></div>
        </div>
      </aside>
    </>
  )
}
