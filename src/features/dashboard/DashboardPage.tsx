import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import type { Workspace } from '../../app/navigation'
import { demoMode } from '../../lib/supabase'
import { calculateOutstandingFeeBalance, demoRoleCan, loadDemoPlatformState, loadDemoSchoolOperations, type DemoPlatformState, type DemoSchoolOperations } from '../../lib/demoOperations'
import { listStudents } from '../../lib/studentRepository'
import { listStaff } from '../../lib/staffRepository'
import { getCurrentDemoAcademicPeriod, listTeacherAssignments, type TeacherAssignmentOption } from '../../lib/schoolCatalog'
import type { RoleKey } from '../../lib/access'
import { SchoolCodeCard } from './SchoolCodeCard'

type Props = { workspace: Workspace; schoolId: string; schoolName: string; displayName: string; role: RoleKey; permissions: string[]; onNavigate: (path: string) => void }
const emptyOps: DemoSchoolOperations = { feeSchedules: [], invoices: [], payments: [], results: [], gradingBands: [], announcements: [], resources: [], assignments: [], attendance: [] }
const money = (amount: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount)
const sameClass = (left: string, right: string) => left.replace(/[^a-z0-9]/gi, '').toUpperCase() === right.replace(/[^a-z0-9]/gi, '').toUpperCase()

function formatDate(date: Date) { return new Intl.DateTimeFormat('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date) }
function firstName(displayName: string) {
  const name = displayName.replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').trim()
  if (/^platform admin$/i.test(name)) return 'Admin'
  return name.split(/\s+/)[0] || 'there'
}

export function DashboardPage({ workspace, schoolId, schoolName, displayName, role, permissions, onNavigate }: Props) {
  const [schoolStudents, setSchoolStudents] = useState<Awaited<ReturnType<typeof listStudents>>>([])
  const [studentCount, setStudentCount] = useState<number | null>(null)
  const [staffCount, setStaffCount] = useState<number | null>(null)
  const [teacherScopes, setTeacherScopes] = useState<TeacherAssignmentOption[]>([])
  const [loadError, setLoadError] = useState('')
  const [ops] = useState(() => demoMode ? loadDemoSchoolOperations(schoolId) : emptyOps)
  const [collectionPeriod, setCollectionPeriod] = useState<'day' | 'week' | 'month'>('month')
  const [platform] = useState<DemoPlatformState | null>(() => demoMode && workspace === 'platform' ? loadDemoPlatformState() : null)
  useEffect(() => {
    if (!['school', 'student'].includes(workspace) || (!demoMode && !permissions.includes('school.dashboard.read'))) return
    let active = true
    void listStudents(schoolId).then((students) => { if (active) { setSchoolStudents(students); setStudentCount(students.length) } }).catch(() => { if (active) setLoadError('Student records are unavailable until the school schema is connected.') })
    if (workspace === 'school') {
      void listStaff(schoolId).then((staff) => { if (active) setStaffCount(staff.length) }).catch(() => { if (active) setStaffCount(null) })
      void listTeacherAssignments(schoolId).then((items) => { if (active) setTeacherScopes(items) }).catch(() => { if (active) setTeacherScopes([]) })
    }
    return () => { active = false }
  }, [schoolId, workspace])

  const can = (permission: string) => demoMode ? demoRoleCan(role, permission) : permissions.includes(permission)
  if (workspace === 'school' && !can('school.dashboard.read')) return <div className="page-content"><section className="panel table-empty"><span className="empty-icon"><Icon name="lock" size={18} /></span><h1>Workspace access is not configured</h1><p>Your school role does not have permission to open a dashboard yet. Contact a school administrator.</p></section></div>

  if (workspace === 'platform') {
    const schools = platform?.schools ?? []
    const cards = [
      { label: 'Registered schools', value: demoMode ? schools.length : '—', note: demoMode ? 'Independent tenant spaces' : 'Platform service not connected', icon: 'school', tone: 'green' },
      { label: 'Active subscriptions', value: demoMode ? schools.filter((item) => item.status === 'active').length : '—', note: 'Platform subscription records', icon: 'credit-card', tone: 'blue' },
      { label: 'Schools in trial', value: demoMode ? schools.filter((item) => item.status === 'trial').length : '—', note: 'Trial access windows', icon: 'history', tone: 'amber' },
      { label: 'Renewal required', value: demoMode ? schools.filter((item) => item.status === 'renewal_required').length : '—', note: 'Review access status', icon: 'report', tone: 'rose' },
    ]
    return <div className="page-content dashboard-page">
      <PageIntro kicker="PRIVATE PLATFORM ADMIN" title={`Good morning, ${firstName(displayName)}`} subtitle="A tenant level view of school health and subscription operations." />
      {demoMode && <DemoStrip />}
      <div className="metric-grid">{cards.map((card) => <MetricCard key={card.label} {...card} onClick={() => onNavigate(card.label === 'Registered schools' ? '/platform/schools' : '/platform/subscriptions')} />)}</div>
      <div className="dashboard-columns"><section className="panel chart-panel"><PanelHeader title="Tenant activity" detail="Recent events across registered school tenants" /><div className="activity-timeline">{(platform?.audit ?? []).slice(0, 4).map((item) => <div className="timeline-row" key={item.id}><span className="timeline-dot" /><div><strong>{item.action}</strong><small>{item.schoolName} · {item.actor}</small></div><time>{new Intl.DateTimeFormat('en-NG', { month: 'short', day: 'numeric' }).format(new Date(item.at))}</time></div>)}</div><button className="text-button" onClick={() => onNavigate('/platform/audit')}>Open audit log <Icon name="arrow" size={14} /></button></section><section className="panel quick-panel"><PanelHeader title="Platform actions" detail="Tenant lifecycle and access" /><QuickAction icon="school" title="Review school directory" detail={`${schools.length} demo tenants`} onClick={() => onNavigate('/platform/schools')} /><QuickAction icon="credit-card" title="Manage subscriptions" detail="Trial, expiry and renewal dates" onClick={() => onNavigate('/platform/subscriptions')} /><QuickAction icon="report" title="View platform reports" detail="Aggregate usage only" onClick={() => onNavigate('/platform/reports')} /></section></div>
      <section className="platform-privacy"><Icon name="lock" size={16} /><span>Super Admin access is restricted to tenant status and aggregate usage. Confidential school records remain inside each school workspace.</span></section>
    </div>
  }

  if (workspace === 'student') {
    if (!demoMode) return <div className="page-content"><PageIntro kicker="CONNECTED STUDENT PORTAL" title={`Welcome, ${displayName}`} subtitle={`${schoolName} · school scoped access`} /><section className="panel table-empty"><span className="module-symbol"><Icon name="lock" size={18} /></span><h2>Student portal records are not connected</h2><p>The production student record schema has not been installed. No demonstration student's results, assignments, or profile are being shown in this signed-in portal.</p></section></div>
    const student = schoolStudents[0]
    if (!student) return <div className="page-content dashboard-page"><PageIntro kicker="CONNECTED STUDENT PORTAL" title={`Welcome, ${displayName}`} subtitle={`${schoolName} · school scoped access`} /><DemoStrip /><section className="panel table-empty"><span className="empty-icon"><Icon name="users" size={20} /></span><h2>No student profile is connected</h2><p>This school has no student record available for the local portal preview yet.</p></section></div>
    const name = student.fullName
    const classLabel = student.classLabel.replaceAll('\uFFFD', '–')
    const dueAssignments = ops.assignments.filter((item) => sameClass(item.classLabel, student.classLabel) && item.status === 'open')
    const publishedResults = ops.results.filter((item) => sameClass(item.classLabel, student.classLabel) && item.status === 'published')
    const notices = ops.announcements.filter((item) => item.status === 'published' && (item.audience === 'all' || sameClass(item.classLabel ?? '', student.classLabel))).slice(0, 2)
    const period = getCurrentDemoAcademicPeriod(schoolId)
    return <div className="page-content dashboard-page student-dashboard">
      <PageIntro kicker="STUDENT PORTAL" title={`Welcome back, ${name.split(' ')[0]}`} subtitle={`${schoolName} · ${classLabel} · ${period.sessionName} ${period.termName}`} />
      {demoMode && <DemoStrip />}
      <section className="portal-welcome"><div><p className="eyebrow">YOUR SCHOOL</p><h2>{schoolName}</h2><p>Your learning portal connects class resources, assignments, school notices and results published by your school.</p><button className="button button-primary" onClick={() => onNavigate('/portal/profile')}>View my profile <Icon name="arrow" size={14} /></button></div><div className="portal-book" aria-hidden="true"><Icon name="book" size={42} /></div></section>
      <div className="metric-grid portal-metrics"><MetricCard label="Open assignments" value={dueAssignments.length} note="Shared with your class" icon="tasks" tone="blue" onClick={() => onNavigate('/portal/assignments')} /><MetricCard label="Published subjects" value={publishedResults.length} note="Results released by school" icon="chart" tone="amber" onClick={() => onNavigate('/portal/results')} /><MetricCard label="Learning resources" value={ops.resources.filter((item) => !item.classLabel || sameClass(item.classLabel, student.classLabel)).length} note="Available to your class" icon="folder" tone="green" onClick={() => onNavigate('/portal/resources')} /><MetricCard label="School notices" value={notices.length} note="Current announcements" icon="megaphone" tone="violet" onClick={() => onNavigate('/portal/announcements')} /></div>
      <div className="dashboard-columns"><section className="panel chart-panel"><PanelHeader title="Upcoming class work" detail="Assignments shared with your class" />{dueAssignments.length ? dueAssignments.slice(0, 3).map((item) => <div className="portal-list-row" key={item.id}><span className="quick-icon lilac"><Icon name="tasks" size={15} /></span><div><strong>{item.title}</strong><small>{item.subject} · due {new Intl.DateTimeFormat('en-NG', { month: 'short', day: 'numeric' }).format(new Date(item.dueDate))}</small></div><StatusTag value={item.submissions.find((submission) => submission.studentId === student.id)?.status ?? 'pending'} /></div>) : <EmptyState title="No open assignments" message="Your teachers have not shared new work yet." />}</section><section className="panel quick-panel"><PanelHeader title="Latest from school" detail="Published notices for your class" />{notices.length ? notices.map((item) => <div className="portal-notice" key={item.id}><strong>{item.title}</strong><small>{item.body}</small></div>) : <EmptyState title="No new notices" message="School announcements will appear here." />}</section></div>
    </div>
  }

  const balance = calculateOutstandingFeeBalance(ops)
  const reviewCount = ops.results.filter((item) => item.status === 'submitted').length
  const canReadStudents = can('students.read')
  const canReadAssignedStudents = can('students.read_assigned')
  const canReadStaff = can('staff.read')
  const canReadFinance = can('finance.read')
  const canReviewResults = can('results.review') || can('results.approve')
  const canEnterResults = can('results.enter_assigned')
  const teacherNameKey = displayName.replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').trim().toLowerCase()
  const assignedClasses = teacherScopes.filter((scope) => scope.teacherName.trim().toLowerCase() === teacherNameKey).map((scope) => scope.classLabel)
  const assignedStudents = demoMode && role === 'teacher' ? schoolStudents.filter((student) => assignedClasses.some((classLabel) => sameClass(student.classLabel, classLabel))).length : null
  const ownResults = demoMode && role === 'teacher' ? ops.results.filter((item) => teacherScopes.some((scope) => scope.teacherName.trim().toLowerCase() === teacherNameKey && sameClass(scope.classLabel, item.classLabel) && scope.subjectName.toLowerCase() === item.subject.toLowerCase())) : []
  const resultCount = canReviewResults ? reviewCount : canEnterResults ? ownResults.filter((item) => item.status === 'draft' || item.status === 'returned').length : 0
  const visibleResultActivity = canReviewResults ? ops.results.slice(0, 2) : canEnterResults ? ownResults.slice(0, 2) : []
  const cards = [
    { label: canReadAssignedStudents && !canReadStudents ? 'Assigned students' : 'Students', value: canReadStudents ? studentCount ?? '-' : canReadAssignedStudents && assignedStudents !== null ? assignedStudents : '-', note: canReadStudents ? 'Current school register' : canReadAssignedStudents ? (assignedStudents !== null ? `${assignedClasses.length} assigned class${assignedClasses.length === 1 ? '' : 'es'}` : 'Assigned class records only') : 'Role restricted', icon: 'users', tone: 'blue', onClick: () => onNavigate('/school/students') },
    { label: 'Staff & teachers', value: canReadStaff ? staffCount ?? '—' : '—', note: canReadStaff ? (demoMode ? 'School staff register' : 'Staff service not connected') : 'Role restricted', icon: 'briefcase', tone: 'teal', onClick: () => onNavigate('/school/staff') },
    { label: canEnterResults && !canReviewResults ? 'Results to submit' : 'Results to review', value: (canReviewResults || canEnterResults) && demoMode ? resultCount : canReviewResults || canEnterResults ? '-' : '-', note: canReviewResults ? (demoMode ? 'Teacher submissions awaiting review' : 'Results service not connected') : canEnterResults ? (demoMode ? 'Your assigned subjects' : 'Assigned subject records') : 'Role restricted', icon: 'chart', tone: 'orange', onClick: () => onNavigate('/school/results') },
    { label: 'Fee balances', value: canReadFinance && demoMode ? money(balance) : '—', note: canReadFinance ? (demoMode ? 'After verified payments' : 'Finance service not connected') : 'Finance access restricted', icon: 'wallet', tone: 'green', onClick: () => onNavigate('/school/finance') },
  ]
  return <div className="page-content dashboard-page">
    <PageIntro kicker="SCHOOL OVERVIEW" title={`Good morning, ${firstName(displayName)}`} subtitle={`${schoolName} · ${formatDate(new Date())}`} action={can('students.manage') && <button className="button button-primary" onClick={() => onNavigate('/school/students')}><Icon name="plus" size={15} /> Register student</button>} />
    {demoMode && <DemoStrip />}{loadError && <div className="notice notice-soft" role="status">{loadError}</div>}
    {role === 'school_proprietor' && <SchoolCodeCard schoolId={schoolId} />}
    <div className="metric-grid">{cards.map((card) => <MetricCard key={card.label} {...card} />)}</div>
    <div className="dashboard-columns"><FeeCollectionsPanel ops={ops} allowed={canReadFinance} period={collectionPeriod} onPeriodChange={setCollectionPeriod} onOpen={() => onNavigate('/school/finance')} /><section className="panel quick-panel"><PanelHeader title="Quick actions" detail="Common school tasks" />{can('students.manage') && <QuickAction icon="user" title="Register a student" detail="Add a learner to your school" onClick={() => onNavigate('/school/students')} />}{(can('results.review') || can('results.approve')) && <QuickAction icon="chart" title="Review results" detail={`${reviewCount} submissions need review`} onClick={() => onNavigate('/school/results')} />}{can('announcements.manage') && <QuickAction icon="megaphone" title="Post an announcement" detail="Share an update with your school" onClick={() => onNavigate('/school/announcements')} />}{!can('students.manage') && !can('results.review') && !can('announcements.manage') && <div className="dashboard-empty"><span className="empty-icon"><Icon name="lock" size={18} /></span><div><strong>Role scoped actions</strong><p>Available tasks appear when your role has access.</p></div></div>}</section></div>
    <section className="panel activity-panel"><PanelHeader title="Recent school activity" detail="Updates available to your role" /><div className="activity-timeline">{(canReadFinance ? ops.payments.slice(0, 2) : []).map((item) => <div className="timeline-row" key={item.id}><span className="timeline-dot timeline-green" /><div><strong>{item.status === 'verified' ? 'Payment verified' : 'Payment awaiting verification'}</strong><small>{item.studentName} · {money(item.amount)} · {item.receiptNumber}</small></div><time>{new Date(item.receivedAt).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })}</time></div>)}{visibleResultActivity.map((item) => <div className="timeline-row" key={item.id}><span className="timeline-dot timeline-orange" /><div><strong>{item.subject} · {item.status.replaceAll('_',' ')}</strong><small>{item.classLabel.replaceAll('\uFFFD','-')} · {item.teacherName}</small></div><time>{new Date(item.updatedAt).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })}</time></div>)}{!canReadFinance && visibleResultActivity.length === 0 && <EmptyState title="No recent activity available" message="Activity appears here when it is within your role permissions." />}</div><button className="text-button" onClick={() => onNavigate('/school/reports')}>View school reports <Icon name="arrow" size={14} /></button></section>
  </div>
}

function FeeCollectionsPanel({ ops, allowed, period, onPeriodChange, onOpen }: { ops: DemoSchoolOperations; allowed: boolean; period: 'day' | 'week' | 'month'; onPeriodChange: (value: 'day' | 'week' | 'month') => void; onOpen: () => void }) {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (period === 'week') start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  if (period === 'month') start.setDate(1)
  const inPeriod = ops.payments.filter((item) => { const received = new Date(item.receivedAt); return received >= start && received <= now })
  const collected = inPeriod.filter((item) => item.status === 'verified').reduce((sum, item) => sum + item.amount, 0)
  const pending = inPeriod.filter((item) => item.status === 'unverified').reduce((sum, item) => sum + item.amount, 0)
  const billed = ops.invoices.reduce((sum, item) => sum + item.amountDue, 0)
  const paid = ops.payments.filter((item) => item.status === 'verified').reduce((sum, item) => sum + item.amount, 0)
  const outstanding = calculateOutstandingFeeBalance(ops)
  const rangeLabel = period === 'day' ? 'today' : period === 'week' ? 'this week' : 'this month'
  return <section className="panel collection-panel"><div className="panel-header"><div><h2>Fee collections</h2><p>School fee payments · {demoMode ? 'local sample ledger' : 'verified records'}</p></div><button className="text-button" onClick={onOpen}>Open finance <Icon name="arrow" size={14} /></button></div><div className="collection-periods" role="tablist" aria-label="Fee collection period">{(['day','week','month'] as const).map((value) => <button type="button" role="tab" aria-selected={period === value} className={period === value ? 'selected' : ''} key={value} onClick={() => onPeriodChange(value)}>{value === 'day' ? 'Today' : value === 'week' ? 'This week' : 'This month'}</button>)}</div>{allowed ? <><div className="collection-primary"><span className="collection-icon"><Icon name="wallet" size={18} /></span><div><small>Verified collections {rangeLabel}</small><strong>{money(collected)}</strong></div><span className="collection-count">{inPeriod.filter((item) => item.status === 'verified').length} payments</span></div><div className="collection-breakdown"><div><span>Outstanding school fees</span><strong>{money(outstanding)}</strong></div><div><span>Awaiting verification {rangeLabel}</span><strong>{money(pending)}</strong></div></div><div className="collection-progress"><span><i style={{ width: `${billed ? Math.min(100, Math.round(paid / billed * 100)) : 0}%` }} /></span><small>{billed ? Math.round(paid / billed * 100) : 0}% of sample fees verified</small></div></> : <div className="collection-locked"><Icon name="lock" size={17} /><span>Fee details are restricted to finance roles.</span></div>}</section>
}

function AnimatedCount({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setShown(value); return }
    let frame = 0
    const start = performance.now()
    const duration = 720
    const tick = (time: number) => { const progress = Math.min(1, (time - start) / duration); const eased = 1 - Math.pow(1 - progress, 3); setShown(Math.round(value * eased)); if (progress < 1) frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{new Intl.NumberFormat('en-NG').format(shown)}</>
}

export { PageIntro }

function MetricCard({ label, value, note, icon, tone, onClick }: { label: string; value: number | string; note: string; icon: string; tone: string; onClick?: () => void }) {
  const body = <><div className="metric-top"><span className={`metric-icon ${tone}`}><Icon name={icon} size={18} /></span><span className="metric-more"><Icon name="arrow" size={15} /></span></div><p className="metric-label">{label}</p><div className="metric-value">{typeof value === 'number' ? <AnimatedCount value={value} /> : value}</div><p className="metric-note">{note}</p></>
  return onClick ? <button className="metric-card metric-card-button" onClick={onClick}>{body}</button> : <article className="metric-card">{body}</article>
}

function PanelHeader({ title, detail }: { title: string; detail: string }) { return <div className="panel-header"><div><h2>{title}</h2><p>{detail}</p></div></div> }
function DemoStrip() { return <div className="demo-data-note"><span className="demo-pulse" /> LOCAL DEMONSTRATION DATA <span>Fictional sample records · browser storage only · not verified production data</span></div> }
function EmptyState({ title, message }: { title: string; message: string }) { return <div className="dashboard-empty"><span className="empty-icon"><Icon name="history" size={19} /></span><div><strong>{title}</strong><p>{message}</p></div></div> }
function QuickAction({ icon, title, detail, onClick }: { icon: string; title: string; detail: string; onClick: () => void }) { return <button className="quick-action" onClick={onClick}><span className="quick-icon mint"><Icon name={icon} size={16} /></span><span><strong>{title}</strong><small>{detail}</small></span><Icon name="chevron" size={14} /></button> }
function StatusTag({ value }: { value: string }) { return <span className={`status-tag status-${value.replaceAll('_','-')}`}><i />{value.replaceAll('_',' ')}</span> }

