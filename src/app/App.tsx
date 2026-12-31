import { lazy, Suspense, useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { Icon } from '../components/Icon'
import { Sidebar } from '../components/Sidebar'
import { roleKeys, type RoleKey } from '../lib/access'
import { demoMode, requireSupabase, supabase, supabaseConfigured } from '../lib/supabase'
import { defaultThemeSettings, type ThemeSettings } from '../lib/theme'
import { loadPlatformThemeSettings } from '../lib/themeRepository'
import { loadSchoolBranding, type SchoolBranding } from '../lib/schoolBrandingRepository'
import { permissionKeys, type PermissionKey } from '../lib/access'
import { loadCurrentDemoTenant, saveCurrentDemoTenant, type DemoTenant } from '../lib/demoTenant'
import { DemoAccessPage, PublicAccessPage, PublicLandingPage, PublicSchoolDomainEntry, PublicSchoolPage, SchoolRegistrationPage } from '../features/public/PublicPages'
import { demoRoleCan, loadDemoPlatformState } from '../lib/demoOperations'
import { SchoolReviewPrompt } from '../features/public/SchoolReviewPrompt'
import { pageTitle, workspaceForRole, workspaceItems, type NavItem, type Workspace } from './navigation'

const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const OperationsPage = lazy(() => import('../features/operations/OperationsPage').then((module) => ({ default: module.OperationsPage })))
const AcademicCatalogPage = lazy(() => import('../features/academics/AcademicCatalogPage').then((module) => ({ default: module.AcademicCatalogPage })))
const SessionsPage = lazy(() => import('../features/academics/SessionsPage').then((module) => ({ default: module.SessionsPage })))
const TeacherAssignmentsPage = lazy(() => import('../features/academics/TeacherAssignmentsPage').then((module) => ({ default: module.TeacherAssignmentsPage })))
const StaffPage = lazy(() => import('../features/staff/StaffPage').then((module) => ({ default: module.StaffPage })))
const StudentsPage = lazy(() => import('../features/students/StudentsPage').then((module) => ({ default: module.StudentsPage })))
const DesignSettingsPage = lazy(() => import('../features/platform-admin/DesignSettingsPage').then((module) => ({ default: module.DesignSettingsPage })))
const SchoolBrandingPage = lazy(() => import('../features/school-dashboard/SchoolBrandingPage').then((module) => ({ default: module.SchoolBrandingPage })))
const SchoolReviewsPage = lazy(() => import('../features/platform-admin/SchoolReviewsPage').then((module) => ({ default: module.SchoolReviewsPage })))

type AppAccess = { role: RoleKey; schoolId: string; schoolName: string; displayName: string; userId: string; canManageStudents: boolean; canManageAcademics: boolean; canManageStaff: boolean; canManageSettings: boolean; permissions: string[] }

const demoNames: Record<RoleKey, string> = {
  platform_super_admin: 'Platform Admin', school_proprietor: 'School Proprietor', management: 'School Proprietor',
  principal: 'School Proprietor', vice_principal: 'Vice Principal', bursar_accountant: 'Bursar / Accountant',
  teacher: 'Mr. Chinedu Okoro', administrative_staff: 'Administrative Staff', student: 'Amina Yusuf',
}
const demoRoleOptions = roleKeys.filter((key) => key !== 'management' && key !== 'principal' && key !== 'platform_super_admin')

function basePath(workspace: Workspace) {
  return workspace === 'platform' ? '/platform' : workspace === 'student' ? '/portal' : '/school'
}

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname || (demoMode ? '/school' : '/login'))
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [demoRole, setDemoRole] = useState<RoleKey>(() => {
    const stored = window.localStorage.getItem('ks.demo.role')
    const role = roleKeys.find((item) => item === stored)
    return role === 'management' || role === 'principal' || role === 'platform_super_admin' ? 'school_proprietor' : role ?? 'school_proprietor'
  })
  const [demoTenant, setDemoTenant] = useState<DemoTenant>(loadCurrentDemoTenant)
  const [sessionUser, setSessionUser] = useState<User | null>(null)
  const [passwordRecovery, setPasswordRecovery] = useState(() => window.sessionStorage.getItem('ks.auth.password-recovery') === 'pending')
  const [authInitialized, setAuthInitialized] = useState(demoMode)
  const [access, setAccess] = useState<AppAccess | null>(null)
  const [authLoading, setAuthLoading] = useState(!demoMode)
  const [authError, setAuthError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [schoolCode, setSchoolCode] = useState('')
  const [loginAudience, setLoginAudience] = useState<'school' | 'teacher' | 'student'>(() => {
    const value = new URLSearchParams(window.location.search).get('role')
    return value === 'teacher' || value === 'student' ? value : 'school'
  })

  function navigate(path: string) {
    if (path !== window.location.pathname) window.history.pushState({}, '', path)
    const target = new URL(path, window.location.origin)
    setPathname(target.pathname)
    const role = target.searchParams.get('role')
    if (target.pathname === '/login') setLoginAudience(role === 'teacher' || role === 'student' ? role : 'school')
  }

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname)
      const role = new URLSearchParams(window.location.search).get('role')
      if (window.location.pathname === '/login') setLoginAudience(role === 'teacher' || role === 'student' ? role : 'school')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (demoMode || !supabase) {
      setAuthLoading(false)
      return
    }
    const authClient = supabase
    let active = true
    void authClient.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError('Could not restore your sign-in session.')
      setAuthInitialized(true)
      setSessionUser(data.session?.user ?? null)
      if (!data.session) setAuthLoading(false)
    })
    const { data: { subscription } } = authClient.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') {
        setAuthInitialized(true)
        window.sessionStorage.setItem('ks.auth.password-recovery', 'pending')
        setPasswordRecovery(true)
        setAccess(null)
        if (window.location.pathname !== '/auth/reset-password') navigate('/auth/reset-password')
        // Avoid doing a Supabase request inside the auth callback; auth-js still holds its session lock there.
        window.setTimeout(() => { void authClient.rpc('begin_password_recovery').then(({ error }) => { if (error) setAuthError('This reset link could not be secured. Request a new password reset link.') }) }, 0)
      }
      setSessionUser(nextSession?.user ?? null)
      if (!nextSession) setAccess(null)
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (demoMode) return
    // A recovery link creates a short-lived Supabase session. Keep that session
    // on the reset form instead of sending it through the normal workspace
    // resolver, which would redirect the user before they can choose a password.
    if (pathname === '/auth/reset-password' || passwordRecovery) {
      setAccess(null)
      setAuthLoading(false)
      return
    }
    if (!sessionUser) {
      setAccess(null)
      setAuthLoading(false)
      return
    }
    let active = true
    setAuthLoading(true)
    void loadAccess(sessionUser).then((nextAccess) => {
      if (!active) return
      setAccess(nextAccess)
      if (nextAccess) {
        const workspace = workspaceForRole(nextAccess.role)
        const wantedPrefix = `/${workspace === 'student' ? 'portal' : workspace}`
        if (!window.location.pathname.startsWith(wantedPrefix)) navigate(basePath(workspace))
      }
    }).catch((error: unknown) => {
      if (active) setAuthError(error instanceof Error ? error.message : 'Your school access could not be loaded.')
    }).finally(() => { if (active) setAuthLoading(false) })
    return () => { active = false }
  }, [sessionUser, pathname, passwordRecovery])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      let loginEmail = email.trim()
      if (loginAudience === 'student') {
        const registrationNumber = email.trim().normalize('NFKC').toUpperCase()
        if (!registrationNumber) throw new Error('Enter your student registration number.')
        if (!/^\d{6}$/.test(password)) throw new Error('Enter the 6-digit student access code issued by your school.')
        let resolvedSchoolId: string | null = null
        const hostResult = await requireSupabase().rpc('resolve_school_for_host', { p_host: window.location.hostname.toLowerCase() })
        const hostTenant = Array.isArray(hostResult.data) ? hostResult.data[0] : hostResult.data
        resolvedSchoolId = hostTenant?.school_id ?? null
        if (!resolvedSchoolId && schoolCode.trim()) {
          const codeResult = await requireSupabase().rpc('resolve_school_for_login', { p_school_code: schoolCode.trim().toLowerCase() })
          const codeTenant = Array.isArray(codeResult.data) ? codeResult.data[0] : codeResult.data
          resolvedSchoolId = codeTenant?.school_id ?? null
        }
        if (!resolvedSchoolId) throw new Error('Enter your school code, or open your school’s own website first.')
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(registrationNumber)))
        const short = [...digest.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
        loginEmail = `s.${short}.${String(resolvedSchoolId).replaceAll('-', '')}@student.kscore.invalid`
      } else if (!loginEmail.includes('@')) {
        if (loginAudience !== 'teacher') throw new Error('Enter the school administrator email address.')
        const username = loginEmail.toLowerCase()
        if (!/^[a-z][a-z0-9._-]{2,31}$/.test(username)) throw new Error('Enter your school email or a valid teacher username.')
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(schoolCode.trim().toLowerCase())) throw new Error('Enter the school code shown by your school administrator.')
        const { data: resolved, error: resolveError } = await requireSupabase().rpc('resolve_school_for_login', { p_school_code: schoolCode.trim().toLowerCase() })
        const tenant = Array.isArray(resolved) ? resolved[0] : resolved
        if (resolveError || !tenant?.school_id) throw new Error('That school code could not be found or is not active. Check the code with your school.')
        loginEmail = `${username}.${String(tenant.school_id).replaceAll('-', '')}@staff.kscore.invalid`
      }
      const { data, error } = await requireSupabase().auth.signInWithPassword({ email: loginEmail, password })
      if (error) throw error
      setSessionUser(data.user)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign-in failed. Check your details and try again.')
      setAuthLoading(false)
    }
  }

  async function signOut() {
    if (access?.schoolId && access.userId) window.sessionStorage.removeItem(`ks.review.session.${access.schoolId}.${access.userId}`)
    if (supabase) await supabase.auth.signOut()
    setSessionUser(null)
    setAccess(null)
    window.sessionStorage.removeItem('ks.auth.password-recovery')
    setPasswordRecovery(false)
    navigate('/login')
  }

  async function sendPasswordReset() {
    setAuthError('')
    if (!email.includes('@')) { setAuthError('Enter your account email first, then choose Forgot password.'); return }
    try {
      const { error } = await requireSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/reset-password` })
      if (error) throw error
      setAuthError('If that address is registered, KS Core has sent a password recovery email. Check your inbox and spam folder.')
    } catch (error) {
      const code = (error as { code?: string } | null)?.code ?? ''
      setAuthError(code.includes('rate_limit') || code.includes('over_email')
        ? 'KS Core could not send another recovery email yet. Wait a little while and try again.'
        : 'KS Core could not send the recovery email. Check the address and try again.')
    }
  }

  if (demoMode) {
    if (pathname === '/') return <PublicLandingPage onNavigate={navigate} />
    if (pathname === '/register-school') return <SchoolRegistrationPage onBack={() => navigate('/')} onRegistered={(tenant) => { saveCurrentDemoTenant(tenant); setDemoTenant(tenant); setDemoRole('school_proprietor'); window.localStorage.setItem('ks.demo.role', 'school_proprietor'); navigate('/school') }} />
    if (pathname === '/access') return <DemoAccessPage onBack={() => navigate('/')} onPublic={(tenant) => navigate(`/site/${tenant.slug}`)} onContinue={(tenant, role) => { saveCurrentDemoTenant(tenant); setDemoTenant(tenant); setDemoRole(role); window.localStorage.setItem('ks.demo.role', role); navigate(basePath(workspaceForRole(role))) }} />
    if (pathname.startsWith('/site/')) {
      const slug = decodeURIComponent(pathname.slice('/site/'.length)).split('/')[0]
      const school = loadDemoPlatformState().schools.find((item) => item.slug === slug)
      if (!school) return <main className="public-form-page"><section className="access-demo-card"><p className="section-kicker">SCHOOL PAGE</p><h1>School page unavailable</h1><p>This school code is not in the local demonstration directory.</p><button className="button button-primary" onClick={() => navigate('/')}>Return to KS home</button></section></main>
      return <PublicSchoolPage school={school} />
    }
    const workspace = workspaceForRole(demoRole)
    const prefix = basePath(workspace)
    const normalizedPath = pathname.startsWith(prefix) ? pathname : prefix
    return <AppShell workspace={workspace} pathname={normalizedPath} role={demoRole} schoolId={demoTenant.schoolId} schoolName={demoTenant.name} displayName={demoNames[demoRole]} canManageStudents={!['student', 'bursar_accountant'].includes(demoRole)} canManageAcademics={!['student', 'teacher', 'bursar_accountant'].includes(demoRole)} canManageStaff={!['student', 'teacher', 'bursar_accountant'].includes(demoRole)} canManageSettings={!['student', 'teacher', 'bursar_accountant'].includes(demoRole)} permissions={[]} mobileNavOpen={mobileNavOpen} setMobileNavOpen={setMobileNavOpen} onNavigate={navigate} onSignOut={() => { setDemoRole('school_proprietor'); window.localStorage.setItem('ks.demo.role', 'school_proprietor'); navigate('/access') }} demoRole={demoRole} onDemoRoleChange={(role) => { setDemoRole(role); window.localStorage.setItem('ks.demo.role', role); navigate(basePath(workspaceForRole(role))) }} />
  }

  if (pathname === '/') return <PublicSchoolDomainEntry host={window.location.hostname} onNavigate={navigate} onFallback={() => <PublicLandingPage onNavigate={navigate} />} />

  if (pathname === '/register-school') return <SchoolRegistrationPage onBack={() => navigate('/')} onRegistered={() => navigate('/login')} />

  if (pathname === '/access') return <PublicAccessPage onBack={() => navigate('/')} onChoose={(role) => navigate(`/login?role=${role}`)} />

  if (pathname === '/auth/reset-password') {
    if (!authInitialized) return <div className="auth-loading"><span className="spinner" />Checking your secure reset link…</div>
    if (!passwordRecovery || !sessionUser) return <PasswordResetUnavailable onBack={() => navigate('/login')} />
    return <PasswordResetScreen onBack={() => void signOut()} onComplete={() => { window.sessionStorage.removeItem('ks.auth.password-recovery'); setPasswordRecovery(false); setSessionUser(null); setAccess(null); navigate('/login') }} />
  }
  if (passwordRecovery) return <PasswordResetScreen onBack={() => void signOut()} onComplete={() => { window.sessionStorage.removeItem('ks.auth.password-recovery'); setPasswordRecovery(false); setSessionUser(null); setAccess(null); navigate('/login') }} />

  if (authLoading) return <div className="auth-loading"><span className="spinner" />Checking your secure school access…</div>
  if (!sessionUser) return <LoginScreen platformLogin={['/creator', '/admin', '/platform'].includes(pathname)} audience={loginAudience} schoolCode={schoolCode} onSchoolCode={setSchoolCode} onChangeAudience={(role) => { setLoginAudience(role); navigate(`/login?role=${role}`) }} onBack={() => navigate('/access')} email={email} password={password} error={authError} configured={supabaseConfigured} onEmail={setEmail} onPassword={setPassword} onSubmit={signIn} onForgotPassword={() => void sendPasswordReset()} />
  if (!access) return <AccessPendingScreen error={authError} onSignOut={signOut} />

  const workspace = workspaceForRole(access.role)
  const prefix = basePath(workspace)
  const normalizedPath = pathname.startsWith(prefix) ? pathname : prefix
  return <AppShell workspace={workspace} pathname={normalizedPath} role={access.role} schoolId={access.schoolId} schoolName={access.schoolName} displayName={access.displayName} userId={access.userId} canManageStudents={access.canManageStudents} canManageAcademics={access.canManageAcademics} canManageStaff={access.canManageStaff} canManageSettings={access.canManageSettings} permissions={access.permissions} mobileNavOpen={mobileNavOpen} setMobileNavOpen={setMobileNavOpen} onNavigate={navigate} onSignOut={signOut} />
}

async function loadAccess(user: User): Promise<AppAccess | null> {
  const client = requireSupabase()
  const adminQuery = await client.from('platform_super_admins').select('user_id').eq('user_id', user.id).maybeSingle()
  if (adminQuery.error) throw new Error('The platform access check is unavailable. Confirm the access-control migration is installed.')
  if (adminQuery.data) return { role: 'platform_super_admin', schoolId: '', schoolName: 'KS Platform', displayName: user.email ?? 'Platform administrator', userId: user.id, canManageStudents: false, canManageAcademics: false, canManageStaff: false, canManageSettings: false, permissions: permissionKeys.filter((permission) => permission.startsWith('platform.')) }

  const host = window.location.hostname.toLowerCase()
  const tenantQuery = await client.rpc('resolve_school_for_host', { p_host: host })
  if (tenantQuery.error) throw new Error('The school access lookup is unavailable. Please try again.')
  let tenant = Array.isArray(tenantQuery.data) ? tenantQuery.data[0] : tenantQuery.data
  if (!tenant?.school_id) {
    // A newly registered school may not have connected a custom domain yet.
    // In that case, resolve only the signed-in user's own active membership.
    const ownMemberships = await client.from('school_memberships').select('school_id').eq('user_id', user.id).eq('status', 'active').limit(2)
    if (ownMemberships.error) throw new Error('Your school membership could not be checked. Please try again.')
    if (ownMemberships.data?.length === 1) {
      const ownSchool = await client.from('schools').select('id, name, status').eq('id', ownMemberships.data[0].school_id).maybeSingle()
      if (ownSchool.error) throw new Error('Your new school workspace could not be loaded.')
      if (ownSchool.data) tenant = { school_id: ownSchool.data.id, school_name: ownSchool.data.name, school_status: ownSchool.data.status }
    }
  }
  if (!tenant?.school_id) throw new Error('This domain is not mapped to a school and your account has no single active school. Contact KS Core support.')

  // school_memberships has an auth.users FK and a roles FK, but deliberately has
  // no FK to profiles. Ask PostgREST for the role only; profile details are read
  // separately so confirmation never fails on a nonexistent embedded relation.
  const membershipQuery = await client.from('school_memberships').select('school_id, roles!inner(role_key)').eq('school_id', tenant.school_id).eq('user_id', user.id).eq('status', 'active').maybeSingle()
  if (membershipQuery.error) throw new Error('Your school membership could not be checked. Contact your school administrator.')
  if (!membershipQuery.data) throw new Error('Your account does not have active access to this school.')
  const membership = membershipQuery.data as unknown as { school_id: string; roles: { role_key: RoleKey } | { role_key: RoleKey }[] }
  const roleRow = Array.isArray(membership.roles) ? membership.roles[0] : membership.roles
  const profileQuery = await client.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle()
  const displayName = profileQuery.data?.display_name || String(user.user_metadata?.owner_name ?? user.user_metadata?.display_name ?? user.email ?? 'School user')
  const permissionList = permissionKeys.filter((permission): permission is PermissionKey => !permission.startsWith('platform.'))
  const permissionResults = await Promise.all(permissionList.map(async (permission) => {
    const result = await client.rpc('has_school_permission', { p_school_id: membership.school_id, p_permission_key: permission })
    if (result.error) throw new Error(`Could not load ${permission} access.`)
    return result.data ? permission : null
  }))
  const grants = permissionResults.filter((permission): permission is PermissionKey => permission !== null)
  return {
    role: roleRow.role_key,
    schoolId: membership.school_id,
    schoolName: tenant.school_name,
    displayName,
    userId: user.id,
    canManageStudents: grants.includes('students.manage') || roleRow.role_key === 'teacher',
    canManageAcademics: grants.includes('academics.manage'),
    canManageStaff: grants.includes('staff.manage'),
    canManageSettings: grants.includes('school.settings.manage'),
    permissions: grants,
  }
}

function AppShell(props: {
  workspace: Workspace; pathname: string; role: RoleKey; schoolId: string; schoolName: string; displayName: string; userId?: string;
  canManageStudents: boolean; canManageAcademics: boolean; canManageStaff: boolean; canManageSettings: boolean; permissions: string[]; mobileNavOpen: boolean; setMobileNavOpen: (open: boolean) => void; onNavigate: (path: string) => void;
  onSignOut: () => void; demoRole?: RoleKey; onDemoRoleChange?: (role: RoleKey) => void;
}) {
  const { workspace, pathname, role, schoolId, schoolName, displayName, userId, canManageStudents, canManageAcademics, canManageStaff, canManageSettings, permissions, mobileNavOpen, setMobileNavOpen, onNavigate, onSignOut, demoRole, onDemoRoleChange } = props
  const [platformTheme, setPlatformTheme] = useState<ThemeSettings>(defaultThemeSettings)
  const [schoolBranding, setSchoolBranding] = useState<SchoolBranding | null>(null)
  useEffect(() => {
    if (workspace !== 'platform') return
    let active = true
    void loadPlatformThemeSettings().then((settings) => { if (active) setPlatformTheme(settings) }).catch(() => { if (active) setPlatformTheme(defaultThemeSettings) })
    return () => { active = false }
  }, [workspace])
  useEffect(() => {
    if ((workspace !== 'school' && workspace !== 'student') || !schoolId) return
    let active = true
    void loadSchoolBranding(schoolId).then((branding) => { if (active) setSchoolBranding(branding) }).catch(() => { if (active) setSchoolBranding(null) })
    return () => { active = false }
  }, [schoolId, workspace])
  const can = (permission: string) => demoMode ? demoRoleCan(role, permission) : permissions.includes(permission)
  const schoolItemPermissions: Record<string, string[]> = {
    dashboard: ['school.dashboard.read'], students: ['students.read','students.read_assigned','students.manage'], staff: ['staff.read','staff.manage'],
    classes: ['academics.read','academics.manage'], subjects: ['academics.read','academics.manage'], sessions: ['academics.read','academics.manage'], 'teacher-assignments': ['academics.read','academics.manage'],
    assignments: ['assignments.read_assigned','assignments.manage_assigned'], finance: ['finance.read','finance.manage'], results: ['results.read_published','results.enter_assigned','results.review','results.approve','results.publish'],
    announcements: ['announcements.read','announcements.manage'], resources: ['resources.read','resources.manage'], reports: ['reports.read'], roles: ['school.roles.manage'], settings: ['school.settings.manage'],
  }
  const items = workspaceItems[workspace].filter((item) => workspace !== 'school' || (item.key === 'students' && !demoMode ? can('students.read') || can('students.manage') : (schoolItemPermissions[item.key] ?? []).some(can)))
  const activeItem = items.find((item) => item.path === pathname) ?? items[0] ?? workspaceItems[workspace][0]
  const activeItemPath = items.some((item) => item.path === pathname) ? pathname : items[0]?.path ?? basePath(workspace)
  useEffect(() => { if (pathname !== activeItemPath) onNavigate(activeItemPath) }, [activeItemPath, onNavigate, pathname])
  const schoolThemeStyle: CSSProperties = workspace !== 'platform' && schoolBranding ? { '--brand-primary': schoolBranding.primaryColor ?? '#1D6A42', '--brand-primary-hover': schoolBranding.primaryColor ?? '#155433', '--brand-accent': schoolBranding.accentColor ?? '#72A47A', '--brand-ink': schoolBranding.secondaryColor ?? '#1C3526' } as CSSProperties : {}
  return <div className={`app-frame workspace-${workspace}`} data-module={activeItem.key} data-palette={workspace === 'platform' ? platformTheme.palette : undefined} data-appearance={workspace === 'platform' ? platformTheme.appearance : schoolBranding?.appearance ?? 'system'} style={schoolThemeStyle}>
    <Sidebar workspace={workspace} pathname={activeItem.path} onNavigate={onNavigate} schoolName={schoolName} displayName={displayName} role={role} permissions={permissions} schoolLogoUrl={schoolBranding?.logoUrl ?? null} open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
    <main className="main-area">
      <header className="app-topbar"><div className="topbar-left"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Icon name="menu" size={19} /></button><div className="breadcrumb"><span>{workspace === 'platform' ? 'Platform' : workspace === 'student' ? 'Student Portal' : schoolName}</span><Icon name="chevron" size={14} /><strong>{pageTitle(workspace, activeItem.path)}</strong></div></div><div className="topbar-actions">{demoMode && <span className="demo-badge"><i /> LOCAL DEMO</span>}{demoRole && onDemoRoleChange && <label className="demo-role"><span>Preview role</span><select value={demoRoleOptions.some((candidate) => candidate === demoRole) ? demoRole : 'school_proprietor'} onChange={(event) => onDemoRoleChange(event.target.value as RoleKey)}>{demoRoleOptions.map((key) => <option value={key} key={key}>{demoNames[key]}</option>)}</select></label>}<button className="topbar-icon" aria-label="Open announcements" title="Open announcements" onClick={() => onNavigate(workspace === 'platform' ? '/platform/audit' : workspace === 'student' ? '/portal/announcements' : '/school/announcements')}><Icon name="bell" size={18} /></button><span className="topbar-divider" /><button className="profile-button" onClick={onSignOut} title="Sign out"><span className="profile-avatar">{initials(displayName)}</span><span className="profile-details"><strong>{displayName}</strong><small>{roleLabel(role)}</small></span><Icon name="logout" size={15} /></button></div></header>
      <div className="page-scroll" key={`${workspace}:${schoolId}:${activeItem.key}`}><Suspense fallback={<div className="page-content page-skeleton" role="status"><span className="skeleton-line skeleton-short" /><span className="skeleton-line skeleton-title" /><span className="skeleton-line skeleton-wide" /><div className="skeleton-grid"><i /><i /><i /><i /></div><span className="sr-only">Loading workspace.</span></div>}>{activeItem.key === 'reviews' && workspace === 'platform' ? <SchoolReviewsPage /> : activeItem.key === 'design' && workspace === 'platform' ? <DesignSettingsPage onSaved={setPlatformTheme} /> : activeItem.key === 'settings' && workspace === 'school' ? <SchoolBrandingPage schoolId={schoolId} schoolName={schoolName} canManage={canManageSettings} onSaved={setSchoolBranding} onNavigate={onNavigate} /> : activeItem.key === 'dashboard' ? <DashboardPage workspace={workspace} schoolId={schoolId} schoolName={schoolName} displayName={displayName} role={role} permissions={permissions} onNavigate={onNavigate} /> : activeItem.key === 'students' && workspace === 'school' ? <StudentsPage schoolId={schoolId} canManage={canManageStudents} assignedTeacherName={role === 'teacher' ? displayName : undefined} /> : ['classes','subjects'].includes(activeItem.key) && workspace === 'school' ? <AcademicCatalogPage key={activeItem.key} schoolId={schoolId} canManage={canManageAcademics} initialTab={activeItem.key === 'subjects' ? 'subjects' : 'classes'} /> : activeItem.key === 'sessions' && workspace === 'school' ? <SessionsPage schoolId={schoolId} canManage={canManageAcademics} /> : activeItem.key === 'teacher-assignments' && workspace === 'school' ? <TeacherAssignmentsPage schoolId={schoolId} canManage={canManageAcademics} /> : activeItem.key === 'staff' && workspace === 'school' ? <StaffPage schoolId={schoolId} canManage={canManageStaff} onNavigate={onNavigate} /> : ['finance','results','announcements','resources','assignments','reports','roles','profile','subjects'].includes(activeItem.key) || workspace === 'platform' && ['schools','subscriptions','payments','reports','audit'].includes(activeItem.key) ? <OperationsPage pageKey={activeItem.key} workspace={workspace} role={role} schoolId={schoolId} schoolName={schoolName} displayName={displayName} permissions={permissions} onNavigate={onNavigate} /> : <ModulePage item={activeItem} workspace={workspace} schoolName={schoolName} />}</Suspense></div>
      <footer className="app-footer"><span>KS Core School Management Platform © 2026</span><span>Secure school workspace</span></footer>
    </main>
    {workspace === 'school' && canManageSettings && userId && <SchoolReviewPrompt schoolId={schoolId} schoolName={schoolName} userId={userId} reviewerName={displayName} />}
  </div>
}

function LoginScreen(props: { platformLogin: boolean; audience: 'school' | 'teacher' | 'student'; schoolCode: string; onSchoolCode: (value: string) => void; onChangeAudience: (role: 'school' | 'teacher' | 'student') => void; onBack: () => void; email: string; password: string; error: string; configured: boolean; onEmail: (value: string) => void; onPassword: (value: string) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onForgotPassword: () => void }) {
  const { platformLogin, audience, schoolCode, onSchoolCode, onChangeAudience, onBack, email, password, error, configured, onEmail, onPassword, onSubmit, onForgotPassword } = props
  const [showPassword, setShowPassword] = useState(false)
  const [schoolBrand, setSchoolBrand] = useState<{ name: string; logoUrl: string | null; primaryColor: string | null; secondaryColor: string | null; accentColor: string | null } | null>(null)
  useEffect(() => {
    const client = supabase
    if (!client || !configured) return
    let active = true
    void Promise.resolve(client.rpc('resolve_school_branding_for_host', { p_host: window.location.hostname.toLowerCase() })).then(({ data }) => {
      if (!active || !data) return
      const row = (Array.isArray(data) ? data[0] : data) as { school_name: string; logo_object_path: string | null; primary_color: string | null; secondary_color: string | null; accent_color: string | null }
      if (!row?.school_name) return
      const logoUrl = row.logo_object_path ? client.storage.from('school-logos').getPublicUrl(row.logo_object_path).data.publicUrl : null
      setSchoolBrand({ name: row.school_name, logoUrl, primaryColor: row.primary_color, secondaryColor: row.secondary_color, accentColor: row.accent_color })
    }).catch(() => { if (active) setSchoolBrand(null) })
    return () => { active = false }
  }, [configured])
  const primary = schoolBrand?.primaryColor ?? '#56616B'
  const loginStyle: CSSProperties = schoolBrand ? { '--brand-primary': primary, '--brand-primary-hover': primary, '--brand-ink': schoolBrand.secondaryColor ?? '#293139', '--brand-accent': schoolBrand.accentColor ?? '#9E7C45', '--brand-selected': `color-mix(in srgb, ${primary} 9%, white)` } as CSSProperties : {}
  const audienceTitle = platformLogin ? 'Platform owner sign in' : audience === 'teacher' ? 'Teacher sign in' : audience === 'student' ? 'Student sign in' : 'School management sign in'
  const roles: Array<{ id: 'school' | 'teacher' | 'student'; label: string }> = [{ id: 'school', label: 'School management' }, { id: 'teacher', label: 'Teacher' }, { id: 'student', label: 'Student' }]
  return <main className="login-screen" style={loginStyle}><section className="login-brand-panel"><a className="login-brand" href="/"><span className="brand-mark">{schoolBrand?.logoUrl ? <img src={schoolBrand.logoUrl} alt={`${schoolBrand.name} logo`} /> : 'KS'}</span><strong>{schoolBrand?.name ?? 'KS'} <span>{schoolBrand ? 'Student & school portal' : 'School Management'}</span></strong></a><div className="login-brand-copy"><p className="section-kicker">{platformLogin ? 'PRIVATE PLATFORM ACCESS' : schoolBrand ? 'SCHOOL ACCESS' : 'A BETTER SCHOOL DAY'}</p><h1>{platformLogin ? 'Welcome, platform owner.' : schoolBrand ? `Welcome to ${schoolBrand.name}.` : <>Everything your school needs, <span>working together.</span></>}</h1><p>{platformLogin ? 'Sign in with your private KS platform administrator account.' : schoolBrand ? 'Sign in with the account provided by your school.' : 'Connected school operations, results and student experiences in one secure workspace.'}</p></div>{!schoolBrand && <div className="login-abstract" aria-hidden="true"><div /><div /><div /></div>}<div className="login-brand-footer">{schoolBrand ? schoolBrand.name : 'Built for Nigerian schools'}</div></section><section className="login-form-side"><div className="login-form-wrap"><p className="section-kicker">{platformLogin ? 'PRIVATE ADMINISTRATOR ACCESS' : 'SECURE SCHOOL ACCESS'}</p><h2>{audienceTitle}</h2><p className="login-subtitle">{platformLogin ? 'Use the email and password assigned to the KS platform owner.' : 'Sign in with the credentials issued for your school account.'}</p>{!platformLogin && <div className="login-audience-tabs" aria-label="Choose sign-in type">{roles.map((role) => <button type="button" key={role.id} className={audience === role.id ? 'selected' : ''} aria-current={audience === role.id ? 'page' : undefined} onClick={() => onChangeAudience(role.id)}>{role.label}</button>)}</div>}<form onSubmit={onSubmit} className="login-form">{(audience === 'teacher' || audience === 'student') && <label className="field"><span>School code <small>{audience === 'student' ? '(leave blank on your school website)' : ''}</small></span><input type="text" autoComplete="organization" required={audience === 'teacher'} value={schoolCode} onChange={(event) => onSchoolCode(event.target.value)} placeholder="e.g. designs-academy" /><small>Students can sign in without this when visiting their school’s own domain.</small></label>}<label className="field"><span>{audience === 'teacher' ? 'Teacher email or username' : audience === 'student' ? 'Student registration number' : 'Administrator email'}</span><input type="text" autoComplete="username" required value={email} onChange={(event) => onEmail(event.target.value)} placeholder={audience === 'teacher' ? 'School email or teacher username' : audience === 'student' ? 'e.g. SCH/26/001' : 'you@school.edu.ng'} /></label><label className="field"><span>{audience === 'student' ? '6-digit school access code' : 'Password'}</span><span className="password-control"><input type={showPassword ? 'text' : 'password'} inputMode={audience === 'student' ? 'numeric' : undefined} pattern={audience === 'student' ? '[0-9]{6}' : undefined} autoComplete="current-password" required value={password} onChange={(event) => onPassword(event.target.value)} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)}><Icon name={showPassword ? 'eye-off' : 'eye'} size={17} /></button></span>{audience !== 'student' && <button type="button" className="text-link forgot-password" onClick={onForgotPassword}>Forgot password?</button>}</label>{audience === 'student' && <p className="login-account-note">Your school issues this private access code. If you lose it, ask the school office to print your card again.</p>}{error && <div className="notice notice-soft" role="status">{error}</div>}{!configured && <div className="notice notice-soft" role="status">Sign-in service is not configured for this build.</div>}<button className="button button-primary login-submit" disabled={!configured}><span>Sign in securely</span><Icon name="arrow" size={16} /></button></form><div className="login-security"><Icon name="check" size={16} /><span>Your account membership determines the school workspace and permissions.</span></div><button type="button" className="text-link login-back" onClick={onBack}>Back to public website</button></div><div className="login-footnote">Need an account? Contact your school administrator.</div></section></main>
}

function PasswordResetScreen({ onBack, onComplete }: { onBack: () => void; onComplete: () => void }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage('')
    if (password.length < 10) { setError('Choose a password with at least 10 characters.'); return }
    if (password !== confirmPassword) { setError('The passwords do not match.'); return }
    setSaving(true)
    try {
      const { error: beginError } = await requireSupabase().rpc('begin_password_recovery')
      if (beginError) throw beginError
      const { error: updateError } = await requireSupabase().auth.updateUser({ password })
      if (updateError) throw updateError
      const { error: completeError } = await requireSupabase().rpc('complete_password_recovery')
      if (completeError) throw completeError
      setMessage('Your password has been updated. You can now sign in with the new password.')
      await requireSupabase().auth.signOut()
      onComplete()
    } catch (updateError) { setError(updateError instanceof Error ? updateError.message : 'The password could not be updated. Request a fresh reset link and try again.') }
    finally { setSaving(false) }
  }
  return <main className="public-form-page"><header className="public-header"><a href="/" className="public-brand"><img className="ks-core-logo" src="/ks-core-logo.png" alt="KS Core — School Management Platform" /></a></header><section className="access-demo-card password-reset-card"><p className="section-kicker">ACCOUNT SECURITY</p><h1>Choose a new password</h1><p>Use the password reset link sent to your account email.</p><form className="public-registration-form" onSubmit={(event) => void submit(event)}><label className="field"><span>New password</span><span className="password-control"><input required minLength={10} autoComplete="new-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)}><Icon name={showPassword ? 'eye-off' : 'eye'} size={17} /></button></span></label><label className="field"><span>Confirm new password</span><span className="password-control"><input required minLength={10} autoComplete="new-password" type={showConfirm ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /><button type="button" className="password-toggle" aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'} onClick={() => setShowConfirm((visible) => !visible)}><Icon name={showConfirm ? 'eye-off' : 'eye'} size={17} /></button></span></label>{error && <div className="notice notice-error" role="alert">{error}</div>}{message && <div className="notice notice-success" role="status">{message}</div>}<button className="button button-primary public-register-submit" disabled={saving || !supabaseConfigured}>{saving ? 'Updating password…' : 'Update password'}</button></form><button type="button" className="text-link reset-back" onClick={onBack}>Return to sign in</button></section></main>
}

function PasswordResetUnavailable({ onBack }: { onBack: () => void }) {
  return <main className="public-form-page"><section className="access-demo-card password-reset-card"><p className="section-kicker">ACCOUNT SECURITY</p><h1>Reset link unavailable</h1><p>This reset link is expired or has already been used. Request another password reset link to continue.</p><button className="button button-primary public-register-submit" onClick={onBack}>Return to sign in</button></section></main>
}

function AccessPendingScreen({ error, onSignOut }: { error: string; onSignOut: () => void }) {
  return <main className="access-pending"><span className="access-mark"><Icon name="school" size={25} /></span><p className="section-kicker">SCHOOL ACCESS</p><h1>We couldn’t open your workspace</h1><p>{error || 'Your account does not have an active school membership.'}</p><button className="button button-secondary" onClick={onSignOut}>Sign out</button></main>
}

const moduleInfo: Record<string, { heading: string; text: string; bullets: string[] }> = {
  schools: { heading: 'School directory', text: 'Manage school onboarding and profile configuration.', bullets: ['School identity and domain', 'Activation and renewal status', 'Subscription plan and usage'] },
  subscriptions: { heading: 'Subscriptions', text: 'Plans, trial periods and school access status.', bullets: ['Free-trial dates', 'Activation and expiry', 'Restricted-access configuration'] },
  payments: { heading: 'Payments', text: 'Platform subscription payments are kept separate from school tuition.', bullets: ['Subscription payment records', 'References and settlement state', 'No school tuition is routed to the platform by default'] },
  audit: { heading: 'Audit log', text: 'Review sensitive platform-level changes.', bullets: ['School onboarding activity', 'Subscription state changes', 'Administrative actions'] },
  staff: { heading: 'Staff & teachers', text: 'Manage the school workforce and assigned teaching responsibilities.', bullets: ['Staff profile and employment details', 'Qualifications and specialisation', 'Teacher class and subject assignments'] },
  classes: { heading: 'Classes & arms', text: 'Configure Nigerian JSS and senior secondary class groups.', bullets: ['JSS1 through JSS3', 'SS1 through SS3', 'School-defined class arms'] },
  subjects: { heading: 'Subjects', text: 'Configure common, shared, Science and Arts subject availability.', bullets: ['School-specific subjects', 'Class-level subject availability', 'Pathway-aware allocations'] },
  sessions: { heading: 'Academic sessions & terms', text: 'Set the active school year and its term structure.', bullets: ['Academic session dates', 'First, Second and Third Term', 'Current-session selection'] },
  'teacher-assignments': { heading: 'Teacher assignments', text: 'Connect teachers to the classes and subjects they may access.', bullets: ['Class and subject assignment', 'Teacher-scoped access', 'Assignment history'] },
  assignments: { heading: 'Assignments', text: 'Manage class work and the student-facing assignment list.', bullets: ['Class-scoped distribution', 'Teacher assignment ownership', 'Student submission status'] },
  finance: { heading: 'Finance & school fees', text: 'Track fee accounts, invoices, part-payments and receipts.', bullets: ['School and class fee structures', 'Append-only payment history', 'Balances and statements'] },
  results: { heading: 'Results management', text: 'Manage scores and publication inside the School Management dashboard.', bullets: ['Teacher submission tracking', 'Master List and missing-score review', 'Approval and publication history'] },
  announcements: { heading: 'Announcements', text: 'Share school-wide and class-specific information.', bullets: ['Audience by school or class', 'Student and teacher notifications', 'Published announcement history'] },
  resources: { heading: 'Resources', text: 'Organise learning material with private access controls.', bullets: ['Categorised school resources', 'Class-level access', 'Private document storage'] },
  reports: { heading: 'Reports & analytics', text: 'Review operational summaries for authorised school roles.', bullets: ['Student and academic summaries', 'Results reports', 'Finance summaries by period'] },
  settings: { heading: 'School settings', text: 'Configure school identity, domains, academic options and permissions.', bullets: ['Branding and verified domains', 'Subject pathway configuration', 'Role permission overrides'] },
  profile: { heading: 'My profile', text: 'Review the profile linked to your school account.', bullets: ['School-linked identity', 'Permitted contact updates', 'Current class and pathway'] },
}

function ModulePage({ item, workspace, schoolName }: { item: NavItem; workspace: Workspace; schoolName: string }) {
  const info = moduleInfo[item.key] ?? { heading: item.label, text: 'This workspace is connected to your school account.', bullets: ['School-scoped records', 'Role-based access', 'Database changes remain version-controlled'] }
  return <div className="page-content"><div className="module-heading"><div className="module-heading-icon"><Icon name={item.icon ?? 'grid'} size={21} /></div><div><p className="section-kicker">{workspace === 'platform' ? 'PLATFORM OPERATIONS' : workspace === 'student' ? 'MY LEARNING' : 'SCHOOL OPERATIONS'}</p><h1>{info.heading}</h1><p>{info.text}</p></div></div><section className="panel module-panel"><div className="module-panel-head"><div><h2>{item.key === 'results' ? 'Results workflow' : item.key === 'schools' ? 'School onboarding' : 'Workspace capabilities'}</h2><p>{workspace === 'platform' ? 'Private KS platform controls' : schoolName}</p></div><span className="module-state"><i /> Connected workspace</span></div><div className="module-capability-list">{info.bullets.map((bullet, index) => <div className="module-capability" key={bullet}><span>{String(index + 1).padStart(2, '0')}</span><strong>{bullet}</strong><Icon name="check" size={16} /></div>)}</div><div className="module-callout"><Icon name="history" size={17} /><p>Database-backed workflows are being implemented in phases. The active modules will use Supabase Row Level Security for school isolation.</p></div></section></div>
}

function roleLabel(role: RoleKey) {
  if (role === 'management' || role === 'principal') return 'School Proprietor'
  return role.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'KS'
}

