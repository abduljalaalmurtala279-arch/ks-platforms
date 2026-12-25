import { useEffect, useState } from 'react'
import { listStudents } from '../../lib/studentRepository'
import { Icon } from '../../components/Icon'
import type { Workspace } from '../../app/navigation'

type Props = { workspace: Workspace; schoolId: string; schoolName: string; displayName: string; onNavigate: (path: string) => void }

const platformCards = [
  { label: 'Registered schools', value: '—', note: 'Platform data not connected', icon: 'school', tone: 'green' },
  { label: 'Active subscriptions', value: '—', note: 'Platform data not connected', icon: 'credit-card', tone: 'blue' },
  { label: 'Schools in trial', value: '—', note: 'Platform data not connected', icon: 'history', tone: 'amber' },
  { label: 'Renewal required', value: '—', note: 'Platform data not connected', icon: 'report', tone: 'rose' },
]

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

export function DashboardPage({ workspace, schoolId, schoolName, displayName, onNavigate }: Props) {
  const [studentCount, setStudentCount] = useState<number | null>(null)
  const [loadError, setLoadError] = useState('')
  useEffect(() => {
    if (workspace !== 'school') return
    let active = true
    listStudents(schoolId).then((students) => { if (active) setStudentCount(students.length) }).catch(() => { if (active) setLoadError('Student counts are unavailable until the school schema is connected.') })
    return () => { active = false }
  }, [schoolId, workspace])

  if (workspace === 'platform') {
    return <div className="page-content">
      <PageIntro kicker="PLATFORM OVERVIEW" title="Good morning, KS team" subtitle="A clear view of the schools and services across your platform." />
      <div className="metric-grid">
        {platformCards.map((card) => <MetricCard key={card.label} {...card} />)}
      </div>
      <section className="panel empty-panel"><div className="panel-header"><div><h2>School activity</h2><p>Recent activity across registered schools</p></div><button className="text-button" onClick={() => onNavigate('/platform/schools')}>Open school directory <Icon name="arrow" size={15} /></button></div><EmptyState icon="school" title="Your school directory is ready" message="Onboard a school to start tracking platform activity and subscription status." action="Register a school" onAction={() => onNavigate('/platform/schools')} /></section>
    </div>
  }

  if (workspace === 'student') {
    return <div className="page-content"><PageIntro kicker="STUDENT PORTAL" title={`Welcome back, ${displayName}`} subtitle="Your school workspace for learning, assignments and published results." />
      <div className="portal-welcome"><div><p className="eyebrow">YOUR SCHOOL</p><h2>{schoolName}</h2><p>Academic session information appears after your school configures it.</p></div><div className="portal-book" aria-hidden="true"><Icon name="book" size={48} /></div></div>
      <div className="student-action-grid"><ActionCard icon="tasks" title="My assignments" text="See work shared with your class." onClick={() => onNavigate('/portal/assignments')} /><ActionCard icon="chart" title="My results" text="View results after your school publishes them." onClick={() => onNavigate('/portal/results')} /><ActionCard icon="folder" title="Learning resources" text="Open school-approved learning material." onClick={() => onNavigate('/portal/resources')} /></div>
    </div>
  }

  return <div className="page-content">
      <PageIntro kicker="SCHOOL OVERVIEW" title={`Good morning, ${displayName}`} subtitle={`${schoolName} · ${formatDate(new Date())}`} action={<button className="button button-primary" onClick={() => onNavigate('/school/students')}><Icon name="plus" size={16} /> Register student</button>} />
    {loadError && <div className="notice notice-soft" role="status">{loadError}</div>}
    <div className="metric-grid">
      <MetricCard label="Students" value={studentCount === null ? '—' : studentCount.toLocaleString('en-NG')} note="Current school register" icon="users" tone="green" onClick={() => onNavigate('/school/students')} />
      <MetricCard label="Staff & teachers" value="—" note="School workforce" icon="briefcase" tone="blue" onClick={() => onNavigate('/school/staff')} />
      <MetricCard label="Results to review" value="—" note="Submission status" icon="chart" tone="amber" onClick={() => onNavigate('/school/results')} />
      <MetricCard label="Fee balances" value="—" note="Current term ledger" icon="wallet" tone="violet" onClick={() => onNavigate('/school/finance')} />
    </div>
    <div className="dashboard-columns">
      <section className="panel chart-panel"><div className="panel-header"><div><h2>School activity</h2><p>Student registration activity for the current session</p></div></div><div className="chart-empty"><span className="empty-icon"><Icon name="chart" size={22} /></span><strong>Activity data will appear here</strong><p>Choose an academic session and begin recording school activity to populate this view.</p></div></section>
      <section className="panel quick-panel"><div className="panel-header"><div><h2>Quick actions</h2><p>Common school tasks</p></div></div><button className="quick-action" onClick={() => onNavigate('/school/students')}><span className="quick-icon mint"><Icon name="user" size={17} /></span><span><strong>Register a student</strong><small>Add a learner to your school</small></span><Icon name="chevron" size={15} /></button><button className="quick-action" onClick={() => onNavigate('/school/results')}><span className="quick-icon lilac"><Icon name="chart" size={17} /></span><span><strong>Review results</strong><small>Check the results workflow</small></span><Icon name="chevron" size={15} /></button><button className="quick-action" onClick={() => onNavigate('/school/announcements')}><span className="quick-icon peach"><Icon name="megaphone" size={17} /></span><span><strong>Post an announcement</strong><small>Share an update with your school</small></span><Icon name="chevron" size={15} /></button></section>
    </div>
    <section className="panel activity-panel"><div className="panel-header"><div><h2>Recent activity</h2><p>Updates from across your school</p></div><button className="text-button" onClick={() => onNavigate('/school/reports')}>View reports <Icon name="arrow" size={15} /></button></div><EmptyState icon="history" title="Your activity will appear here" message="School updates, result submissions and finance activity will be listed as they happen." /></section>
  </div>
}

export function PageIntro({ kicker, title, subtitle, action }: { kicker: string; title: string; subtitle?: string; action?: React.ReactNode }) {
  return <div className="page-intro"><div><p className="section-kicker">{kicker}</p><h1>{title}</h1>{subtitle && <p className="page-subtitle">{subtitle}</p>}</div>{action && <div className="page-intro-action">{action}</div>}</div>
}

function MetricCard({ label, value, note, icon, tone, onClick }: { label: string; value: string; note: string; icon: string; tone: string; onClick?: () => void }) {
  const body = <><div className="metric-top"><span className={`metric-icon ${tone}`}><Icon name={icon} size={18} /></span><span className="metric-more"><Icon name="more" size={17} /></span></div><p className="metric-label">{label}</p><div className="metric-value">{value}</div><p className="metric-note">{note}</p></>
  return onClick ? <button className="metric-card metric-card-button" onClick={onClick}>{body}</button> : <article className="metric-card">{body}</article>
}

function EmptyState({ icon, title, message, action, onAction }: { icon: string; title: string; message: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={22} /></span><h3>{title}</h3><p>{message}</p>{action && onAction && <button className="button button-secondary" onClick={onAction}>{action}</button>}</div>
}

function ActionCard({ icon, title, text, onClick }: { icon: string; title: string; text: string; onClick: () => void }) {
  return <button className="action-card" onClick={onClick}><span className="action-card-icon"><Icon name={icon} size={20} /></span><h3>{title}</h3><p>{text}</p><span className="action-link">Open <Icon name="arrow" size={14} /></span></button>
}
