import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { loadDemoPlatformState, saveDemoPlatformState, type DemoPlatformSchool } from '../../lib/demoOperations'
import type { RoleKey } from '../../lib/access'
import type { DemoTenant } from '../../lib/demoTenant'
import { loadSchoolSiteMedia } from '../../lib/schoolSiteMedia'
import { loadPublicSchoolSiteForHost, loadSchoolBranding, type SchoolBranding, type PublicSchoolSite } from '../../lib/schoolBrandingRepository'
import { loadDemoSchoolOperations } from '../../lib/demoOperations'
import { demoMode, requireSupabase, supabase, supabaseConfigured } from '../../lib/supabase'
import { classifySignupResponse } from '../../lib/signupFeedback'

export function PublicLandingPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return <main className="public-site"><header className="public-header"><a href="/" className="public-brand"><img className="ks-core-logo" src="/ks-core-logo.png" alt="KS Core — School Management Platform" /></a><nav aria-label="Public navigation"><a href="#modules">For your school</a><a href="#security">Security</a><a href="#contact">Contact</a><button className="button button-secondary button-small" onClick={() => onNavigate('/access')}>Sign in</button></nav></header><section className="public-hero"><div className="public-hero-copy"><p className="section-kicker">BUILT FOR NIGERIAN SCHOOLS</p><h1>One school. One connected way to work.</h1><p>Bring student records, staff, school fees, results and the student portal together in a workspace branded for your school.</p><div className="public-actions"><button className="button button-primary" onClick={() => onNavigate('/register-school')}>Register your school <Icon name="arrow" size={15} /></button><button className="button button-secondary" onClick={() => onNavigate('/school')}>Open the KS demo</button><button className="button button-secondary" onClick={() => onNavigate('/access')}>Sign in</button></div><div className="public-trust"><span><Icon name="check" size={14} /> School-specific workspace</span><span><Icon name="lock" size={14} /> Role-based access</span></div><div className="public-contact-strip"><strong>Talk to KS Core</strong><a href="https://wa.me/2349014790093" target="_blank" rel="noreferrer">WhatsApp 090 1479 0093</a><a href="https://wa.me/2347064606622" target="_blank" rel="noreferrer">WhatsApp 070 6460 6622</a></div></div><div className="public-preview" aria-label="KS school workspace preview"><div className="public-preview-top"><span /><span /><span /><small>KS SCHOOL WORKSPACE</small></div><div className="public-preview-heading"><span className="public-preview-icon"><Icon name="school" size={18} /></span><div><strong>KS Demonstration School</strong><small>School overview</small></div><span className="public-demo-label">LOCAL DEMO</span></div><div className="public-preview-stats"><article><small>Students</small><strong>420</strong><i className="preview-blue" /></article><article><small>Fee balances</small><strong>₦2.4m</strong><i className="preview-green" /></article><article><small>Results to review</small><strong>08</strong><i className="preview-orange" /></article></div><div className="public-preview-chart"><div><strong>School operations</strong><small>Current academic session</small></div><span><i /><i /><i /><i /><i /><i /><i /></span></div><div className="public-preview-row"><span className="preview-dot" /><span>First term results are ready for review</span><small>Today</small></div><div className="public-preview-row"><span className="preview-dot green-dot" /><span>Fee payment verified · KS-RCPT-260406</span><small>Today</small></div></div></section><section className="public-proof"><div><strong>One workspace</strong><span>For each registered school</span></div><div><strong>One shared record</strong><span>For school and student views</span></div><div><strong>Clear role boundaries</strong><span>For staff and administration</span></div></section><PublicReviewFeed /><section className="public-learning"><img src="/students-learning.png" alt="Nigerian students studying together in class" /><div><p className="section-kicker">A CONNECTED SCHOOL DAY</p><h2>More time for the work that matters.</h2><p>KS Core connects school teams, teachers and students around shared school records, so people can spend more time teaching and learning.</p><button className="button button-secondary" onClick={() => onNavigate('/register-school')}>See how your school can start <Icon name="arrow" size={14} /></button></div></section><section className="public-modules" id="modules"><div className="public-section-heading"><p className="section-kicker">SCHOOL OPERATIONS</p><h2>Daily school work, in one place</h2><p>Give your team a clear view of the records and tasks their role needs.</p></div><div className="public-module-grid">{[{ title: 'Students & classes', icon: 'users', tone: 'blue', text: 'Register students, manage class arms and keep school profiles up to date.' }, { title: 'Results management', icon: 'chart', tone: 'orange', text: 'Teachers submit subject scores, while school management reviews and publishes results.' }, { title: 'Fees & finance', icon: 'wallet', tone: 'green', text: 'Track school fees, payments, verification and receipts in a school ledger.' }, { title: 'Student portal', icon: 'book', tone: 'teal', text: 'Share class resources, assignments, notices and published results with students.' }].map((item) => <article className="public-module-card" key={item.title}><span className={`public-module-icon ${item.tone}`}><Icon name={item.icon} size={18} /></span><h3>{item.title}</h3><p>{item.text}</p></article>)}</div></section><section className="public-security" id="security"><span className="public-security-icon"><Icon name="lock" size={19} /></span><div><p className="section-kicker">SCHOOL BOUNDARIES</p><h2>Each school gets its own workspace.</h2><p>School domains identify the tenant, while role permissions and database policies control access to school records. Platform administration stays separate from confidential student information.</p></div><button className="text-button" onClick={() => onNavigate('/access')}>Open the school portal <Icon name="arrow" size={14} /></button></section><footer className="public-footer" id="contact"><span>KS Core School Management Platform © 2026</span><a href="https://wa.me/2349014790093" target="_blank" rel="noreferrer">WhatsApp 090 1479 0093</a><a href="https://wa.me/2347064606622" target="_blank" rel="noreferrer">WhatsApp 070 6460 6622</a></footer></main>
}

export function PublicSchoolDomainEntry({ host, onNavigate, onFallback }: { host: string; onNavigate: (path: string) => void; onFallback: () => React.ReactNode }) {
  const [school, setSchool] = useState<PublicSchoolSite | null>(null)
  const [resolved, setResolved] = useState(false)
  useEffect(() => {
    let active = true
    void loadPublicSchoolSiteForHost(host).then((value) => { if (active) setSchool(value) }).catch(() => { if (active) setSchool(null) }).finally(() => { if (active) setResolved(true) })
    return () => { active = false }
  }, [host])
  if (!resolved) return <main className="public-form-page"><div className="auth-loading" role="status"><span className="spinner" />Opening school website…</div></main>
  if (!school) return onFallback()
  const theme = { '--public-school-primary': school.primaryColor ?? '#24643E', '--public-school-accent': school.accentColor ?? '#5B9B6B' } as React.CSSProperties
  const initials = school.schoolName.split(/\s+/).filter(Boolean).slice(0, 3).map((part) => part[0]).join('').toUpperCase()
  return <PublicSchoolWebsite school={school} host={host} theme={theme} initials={initials} onNavigate={onNavigate} />
}

function PublicSchoolWebsite({ school, host, theme, initials, onNavigate }: { school: PublicSchoolSite; host: string; theme: React.CSSProperties; initials: string; onNavigate: (path: string) => void }) {
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [resultCode, setResultCode] = useState('')
  const [verifiedResult, setVerifiedResult] = useState<Record<string, unknown> | null>(null)
  const [lookupError, setLookupError] = useState('')
  const [lookingUp, setLookingUp] = useState(false)
  async function verifyResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLookupError(''); setVerifiedResult(null); setLookingUp(true)
    try {
      const { data, error } = await requireSupabase().rpc('verify_public_student_result', { p_host: host.toLowerCase(), p_registration_number: registrationNumber.trim(), p_result_code: resultCode.trim() })
      if (error) throw error
      setVerifiedResult(data as Record<string, unknown>)
    } catch {
      setLookupError('We could not verify those details. Check the registration number and result code with your school.')
    } finally { setLookingUp(false) }
  }
  return <main className="school-public-site" style={theme}>
    <header className="school-public-header"><a href="/" className="public-brand"><span className="public-mark">{school.logoUrl ? <img src={school.logoUrl} alt={`${school.schoolName} logo`} /> : initials}</span><span><strong>{school.schoolName}</strong><small>School website and portal</small></span></a><div className="school-public-actions"><button className="button button-secondary button-small" onClick={() => onNavigate('/login?role=school')}>School management sign in</button><button className="button button-secondary button-small" onClick={() => onNavigate('/login?role=teacher')}>Teacher sign in</button><button className="button button-primary button-small" onClick={() => onNavigate('/login?role=student')}>Student sign in</button></div></header>
    <section className="school-public-hero"><div><p className="section-kicker">WELCOME TO {school.schoolName.toUpperCase()}</p><h1>Your school, your community.</h1><p>Read school announcements or securely check a published student result.</p></div><div className="school-domain-brand-panel"><span className="public-mark">{school.logoUrl ? <img src={school.logoUrl} alt="" /> : initials}</span><strong>{school.schoolName}</strong><small>Official school website</small></div></section>
    <section className="school-public-columns"><section className="panel school-public-panel"><div className="panel-header"><div><h2>School announcements</h2><p>Notices published for the whole school</p></div></div>{school.announcements.length ? school.announcements.map((item) => <article className="school-public-row" key={item.id}><span className="school-public-bullet" /><div><strong>{item.title}</strong><p>{item.body}</p></div><time>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short' }).format(new Date(item.published_at))}</time></article>) : <div className="table-empty"><h3>No public announcements yet</h3><p>School-wide announcements will appear here after publication.</p></div>}</section>
      <section className="panel school-public-panel public-result-checker"><div className="panel-header"><div><h2>Check a published result</h2><p>Use the details printed on your school-issued result code card.</p></div></div><form className="public-result-form" onSubmit={(event) => void verifyResult(event)}><label className="field"><span>Student registration number</span><input required maxLength={40} autoComplete="username" value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} placeholder="Enter registration number" /></label><label className="field"><span>Result verification code</span><input required maxLength={32} autoComplete="one-time-code" value={resultCode} onChange={(event) => setResultCode(event.target.value.toUpperCase())} placeholder="Enter the code issued by your school" /></label>{lookupError && <div className="notice notice-error" role="alert">{lookupError}</div>}<button className="button button-primary" disabled={lookingUp}>{lookingUp ? 'Checking result…' : 'Verify and view result'} <Icon name="arrow" size={14} /></button></form>{verifiedResult && <PublicResultCard result={verifiedResult} />}</section>
    </section><footer className="public-footer"><span>{school.schoolName}</span><span>School-specific public website</span><button className="text-button" onClick={() => onNavigate('/access')}>Return to KS Core</button></footer>
  </main>
}

function PublicResultCard({ result }: { result: Record<string, unknown> }) {
  const student = (result.student_result ?? {}) as { full_name?: string; registration_number?: string; subjects?: Array<{ subject_name: string; components: Array<{ code: string; score: number | null; maximum_score: number }> }> }
  const subjects = student.subjects ?? []
  return <section className="public-result-card" aria-live="polite"><div className="public-result-heading"><div><p className="section-kicker">PUBLISHED STUDENT RESULT</p><h3>{student.full_name}</h3><p>{String(result.school_name ?? '')} · {String(result.session_name ?? '')} · {String(result.term_name ?? '')}</p></div><button type="button" className="button button-secondary button-small" onClick={() => window.print()}>Print result</button></div><p className="public-result-registration">Registration number <strong>{student.registration_number}</strong></p><div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>CA 1</th><th>CA 2</th><th>Exam</th><th>Total</th></tr></thead><tbody>{subjects.map((subject) => { const score = (code: string) => subject.components.find((item) => item.code === code)?.score ?? '—'; const total = subject.components.reduce((sum, item) => sum + Number(item.score ?? 0), 0); return <tr key={subject.subject_name}><td><strong>{subject.subject_name}</strong></td><td>{score('CA1')}</td><td>{score('CA2')}</td><td>{score('EXAM')}</td><td>{total}</td></tr> })}</tbody></table></div><small className="public-result-views">Each verification code permits up to five successful result views.</small></section>
}

export function PublicAccessPage({ onBack, onChoose }: { onBack: () => void; onChoose: (role: 'school' | 'teacher' | 'student') => void }) {
  const roles = [
    { id: 'school' as const, title: 'School management', detail: 'Proprietors and authorised school staff', icon: 'school' },
    { id: 'student' as const, title: 'Student', detail: 'Your school portal, fees and results', icon: 'user' },
    { id: 'teacher' as const, title: 'Teacher', detail: 'Assigned classes, subjects and results', icon: 'book' },
  ]
  return <main className="public-form-page"><header className="public-header"><a href="/" className="public-brand"><img className="ks-core-logo" src="/ks-core-logo.png" alt="KS Core — School Management Platform" /></a><button className="button button-secondary button-small" onClick={onBack}>Back to home</button></header><section className="access-demo-card"><p className="section-kicker">SCHOOL ACCESS</p><h1>Choose your sign-in</h1><p>School accounts open the workspace permitted for that account. Platform administration uses a private address and does not appear here.</p><div className="demo-role-grid access-role-grid">{roles.map((role) => <button type="button" key={role.id} className="demo-role-card" onClick={() => onChoose(role.id)}><span><Icon name={role.icon} size={17} /></span><strong>{role.title}</strong><small>{role.detail}</small></button>)}<button type="button" className="demo-role-card school-public-access-card" onClick={onBack}><span><Icon name="school" size={17} /></span><strong>School public access</strong><small>View school announcements and check published results</small></button></div></section></main>
}

function PublicReviewFeed() {
  const [reviews, setReviews] = useState<Array<{ id: string; public_school_name: string; reviewer_display_name: string; rating: number; review_text: string }>>([])
  useEffect(() => {
    if (demoMode || !supabase) return
    let active = true
    void supabase.from('school_reviews').select('id,public_school_name,reviewer_display_name,rating,review_text').eq('status', 'published').order('created_at', { ascending: false }).limit(6).then(({ data }) => { if (active && data) setReviews(data) })
    return () => { active = false }
  }, [])
  return <section className="public-reviews" aria-labelledby="public-reviews-title"><div className="public-section-heading"><p className="section-kicker">SCHOOL COMMUNITY</p><h2 id="public-reviews-title">What schools say about KS Core</h2><p>Reviews appear here after they are submitted by a school and approved.</p></div>{reviews.length ? <div className="public-review-grid">{reviews.map((review) => <article className="public-review-card" key={review.id}><div className="public-review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}<span>{'★'.repeat(5 - review.rating)}</span></div><blockquote>“{review.review_text}”</blockquote><strong>{review.reviewer_display_name}</strong><small>{review.public_school_name}</small></article>)}</div> : <div className="public-review-empty"><Icon name="chat" size={18} /><span>School reviews will appear here after they are approved.</span></div>}</section>
}

export function SchoolRegistrationPage({ onBack, onRegistered }: { onBack: () => void; onRegistered: (tenant: DemoTenant) => void }) {
  const [form, setForm] = useState({ name: '', slug: '', owner: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [resending, setResending] = useState(false)
  const [showSignInLink, setShowSignInLink] = useState(false)
  const [canResendConfirmation, setCanResendConfirmation] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice(''); setShowSignInLink(false); setCanResendConfirmation(false)
    const slug = form.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
    if (!demoMode) {
      if (form.password.length < 10) { setError('Choose a password with at least 10 characters.'); return }
      if (form.password !== form.confirmPassword) { setError('The passwords do not match.'); return }
      setSaving(true)
      try {
        const { data, error: signupError } = await requireSupabase().auth.signUp({
          email: form.email.trim().toLowerCase(),
          password: form.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/confirmed`,
            data: { signup_type: 'school_registration', school_name: form.name.trim(), school_slug: slug, owner_name: form.owner.trim(), phone: form.phone.trim() },
          },
        })
        if (signupError) throw signupError
        if (data.session) setNotice('Your account is ready. Your email has been confirmed and you can sign in.')
        else {
          const state = classifySignupResponse(data.user)
          if (state === 'confirmation_sent') {
            setNotice(`Supabase reports that a confirmation email was sent to ${form.email.trim()}. Check Inbox and Spam. If it does not arrive, the built-in sender only delivers to Supabase organization team addresses and allows 2 emails per hour.`)
            setCanResendConfirmation(true)
          } else if (state === 'existing_account') {
            setNotice('No new confirmation email was sent for this request. If you already have a KS account, sign in or use Forgot password. If this email is new, check the address and try again later.')
            setShowSignInLink(true)
          } else {
            setNotice('Supabase did not confirm that it sent a confirmation email. Check the address and try again later. Its built-in sender is limited to Supabase organization team addresses and 2 emails per hour.')
            setCanResendConfirmation(true)
          }
        }
      } catch (signupError) {
        const message = signupError instanceof Error ? signupError.message : 'School registration could not be completed.'
        const lowerMessage = message.toLowerCase()
        if (lowerMessage.includes('email address not authorized')) setError('Supabase’s built-in email sender cannot deliver to this address. The address must be part of the Supabase organization team, or the project needs custom SMTP.')
        else if (lowerMessage.includes('over_email_send_rate_limit') || lowerMessage.includes('email rate limit exceeded')) setError('Supabase’s built-in sender allows 2 emails per hour. Wait before trying again, or use custom SMTP.')
        else setError(message.includes('already registered') ? 'An account with this email already exists. Sign in or use Forgot password.' : message)
      } finally { setSaving(false) }
      return
    }
    const state = loadDemoPlatformState()
    if (state.schools.some((school) => school.slug === slug)) { setError('That school code is already in use in this browser demo.'); return }
    setSaving(true)
    const domain = `${slug}.school.example.ng`
    const school: DemoPlatformSchool = { id: `demo-platform-${crypto.randomUUID()}`, name: form.name.trim(), slug, domain, status: 'trial', plan: 'Trial', trialEndsAt: '2027-01-31', activatedAt: null, expiresAt: null, studentCount: 0, createdAt: new Date().toISOString().slice(0,10), ownerName: form.owner.trim(), contactEmail: form.email.trim(), phone: form.phone.trim() }
    saveDemoPlatformState({ ...state, schools: [school, ...state.schools], audit: [{ id: `demo-audit-${crypto.randomUUID()}`, action: 'Demo school registration started', schoolName: school.name, actor: form.owner.trim(), at: new Date().toISOString() }, ...state.audit] })
    window.setTimeout(() => onRegistered({ schoolId: `demo-school-${slug}`, name: school.name, slug, domain }), 120)
  }
  async function resendConfirmation() {
    setError('')
    setResending(true)
    try {
      const { error: resendError } = await requireSupabase().auth.resend({ type: 'signup', email: form.email.trim().toLowerCase(), options: { emailRedirectTo: `${window.location.origin}/auth/confirmed` } })
      if (resendError) throw resendError
      setNotice(`Supabase accepted a confirmation resend request for ${form.email.trim()}. Check Inbox and Spam.`)
    } catch (resendError) {
      const message = resendError instanceof Error ? resendError.message : 'The confirmation email could not be resent.'
      const lowerMessage = message.toLowerCase()
      if (lowerMessage.includes('email address not authorized')) setError('Supabase’s built-in email sender cannot deliver to this address. The address must be part of the Supabase organization team, or the project needs custom SMTP.')
      else if (lowerMessage.includes('over_email_send_rate_limit') || lowerMessage.includes('email rate limit exceeded')) setError('Supabase’s built-in sender allows 2 emails per hour. Wait before trying again, or use custom SMTP.')
      else setError(message)
    } finally { setResending(false) }
  }
  return <main className="public-form-page"><header className="public-header"><a href="/" className="public-brand"><img className="ks-core-logo" src="/ks-core-logo.png" alt="KS Core — School Management Platform" /></a><button type="button" className="button button-secondary button-small" onClick={onBack}>Back to home</button></header><section className="public-form-layout"><div className="public-form-aside"><p className="section-kicker">SCHOOL ONBOARDING</p><h1>Set up your school workspace.</h1><p>Create the school administrator account and confirm its email address to finish registration.</p><div className="registration-steps"><span><i>1</i> School profile</span><span><i>2</i> Administrator account</span><span><i>3</i> Confirm your email</span></div></div><section className="public-form-card"><p className="section-kicker">{demoMode ? 'LOCAL DEMONSTRATION' : 'SECURE SCHOOL REGISTRATION'}</p><h2>Register your school</h2><p>{demoMode ? 'Creates a fictional tenant in this browser only.' : 'Your school account is protected by Supabase Auth. We will email a confirmation link before sign-in.'}</p><form className="public-registration-form" onSubmit={submit}><label className="field"><span>School name <b>*</b></span><input required maxLength={180} value={form.name} onChange={(event) => { const name = event.target.value; setForm((current) => ({ ...current, name, slug: current.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })) }} placeholder="e.g. Designs Academy" /></label><label className="field"><span>School code <b>*</b></span><input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={60} value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value.toLowerCase() }))} placeholder="designs-academy" /><small>Used as the unique school identifier. Use lowercase letters, numbers and hyphens.</small></label><label className="field"><span>Proprietor / administrator full name <b>*</b></span><input required maxLength={160} autoComplete="name" value={form.owner} onChange={(event) => setForm((current) => ({ ...current, owner: event.target.value }))} placeholder="Full name" /></label><label className="field"><span>Administrator email <b>*</b></span><input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} placeholder="you@school.edu.ng" /></label><label className="field"><span>Phone number <b>*</b></span><input required type="tel" autoComplete="tel" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} placeholder="080..." /></label>{!demoMode && <><label className="field"><span>Password <b>*</b></span><span className="password-control"><input required type={showPassword ? 'text' : 'password'} minLength={10} autoComplete="new-password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)}><Icon name={showPassword ? 'eye-off' : 'eye'} size={17} /></button></span><small>Use at least 10 characters.</small></label><label className="field"><span>Confirm password <b>*</b></span><span className="password-control"><input required type={showConfirmPassword ? 'text' : 'password'} minLength={10} autoComplete="new-password" value={form.confirmPassword} onChange={(event) => setForm((current) => ({ ...current, confirmPassword: event.target.value }))} /><button type="button" className="password-toggle" aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'} onClick={() => setShowConfirmPassword((visible) => !visible)}><Icon name={showConfirmPassword ? 'eye-off' : 'eye'} size={17} /></button></span></label></>}{error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}<button className="button button-primary public-register-submit" disabled={saving || (!demoMode && !supabaseConfigured)}>{saving ? 'Creating your account…' : demoMode ? 'Create demo workspace' : 'Register school'} <Icon name="arrow" size={15} /></button></form>{showSignInLink && <a className="text-link reset-back" href="/login">School sign in</a>}{canResendConfirmation && !demoMode && <button type="button" className="button button-secondary public-register-submit" disabled={resending || !form.email.trim()} onClick={() => void resendConfirmation()}>{resending ? 'Requesting another email…' : 'Resend confirmation email'}</button>}</section></section></main>
}

export function DemoAccessPage({ onBack, onContinue, onPublic }: { onBack: () => void; onContinue: (tenant: DemoTenant, role: RoleKey) => void; onPublic: (tenant: DemoTenant) => void }) {
  const platform = loadDemoPlatformState()
  const [schoolId, setSchoolId] = useState(platform.schools[0]?.id ?? '')
  const [role, setRole] = useState<RoleKey>('management')
  const roles: Array<{ id: RoleKey; title: string; detail: string; icon: string }> = [{ id: 'management', title: 'School management', detail: 'School dashboard and administration', icon: 'school' }, { id: 'student', title: 'Student', detail: 'Published results and class work', icon: 'user' }, { id: 'teacher', title: 'Teacher', detail: 'Assigned classes and subjects', icon: 'book' }]
  function start() {
    const school = platform.schools.find((item) => item.id === schoolId)
    if (!school) return
    const tenant: DemoTenant = { schoolId: school.slug === 'ks-demonstration' ? 'demo-school' : `demo-school-${school.slug}`, name: school.name, slug: school.slug, domain: school.domain }
    onContinue(tenant, role)
  }
  function openPublic() {
    const school = platform.schools.find((item) => item.id === schoolId)
    if (!school) return
    onPublic({ schoolId: school.slug === 'ks-demonstration' ? 'demo-school' : `demo-school-${school.slug}`, name: school.name, slug: school.slug, domain: school.domain })
  }
  return <main className="public-form-page"><header className="public-header"><a href="/" className="public-brand"><span className="public-mark">KS</span><span><strong>KS School Studio</strong><small>School Management Platform</small></span></a><button className="button button-secondary button-small" onClick={onBack}>Back to home</button></header><section className="access-demo-card"><p className="section-kicker">ROLE PREVIEW</p><h1>Open a school workspace</h1><p>This preview changes the local demonstration role. It does not authenticate an account.</p><label className="field"><span>School tenant</span><select value={schoolId} onChange={(event) => setSchoolId(event.target.value)}>{platform.schools.map((school) => <option value={school.id} key={school.id}>{school.name} · {school.slug}</option>)}</select></label><div className="demo-role-grid access-role-grid">{roles.map((item) => <button type="button" key={item.id} className={`demo-role-card ${role === item.id ? 'selected' : ''}`} onClick={() => setRole(item.id)}><span><Icon name={item.icon} size={16} /></span><strong>{item.title}</strong><small>{item.detail}</small></button>)}<button type="button" className="demo-role-card school-public-access-card" onClick={openPublic}><span><Icon name="school" size={17} /></span><strong>School public access</strong><small>Open the selected school’s announcements and result check</small></button></div><button className="button button-primary public-register-submit" onClick={start}>Continue to preview <Icon name="arrow" size={15} /></button></section></main>
}

function localDemoResultCode(registrationNumber: string) {
  const digits = registrationNumber.replace(/\D/g, '').padStart(7, '0').slice(-7)
  return `KSD${digits}`
}

export function PublicSchoolPage({ school }: { school: DemoPlatformSchool }) {
  const schoolId = school.slug === 'ks-demonstration' ? 'demo-school' : `demo-school-${school.slug}`
  const [branding, setBranding] = useState<SchoolBranding | null>(null)
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [resultCode, setResultCode] = useState('')
  const [resultError, setResultError] = useState('')
  const [verified, setVerified] = useState<{ studentName: string; registrationNumber: string; classLabel: string; subjects: Array<{ subject: string; score: number; maximum: number }> } | null>(null)
  useEffect(() => { let active = true; void loadSchoolBranding(schoolId).then((value) => { if (active) setBranding(value) }).catch(() => { if (active) setBranding(null) }); return () => { active = false } }, [schoolId])
  const media = loadSchoolSiteMedia(schoolId)
  const ops = loadDemoSchoolOperations(schoolId)
  const publishedResults = ops.results.filter((item) => item.status === 'published')
  const notices = ops.announcements.filter((item) => item.status === 'published' && item.audience === 'all')
  const publicAssignments = ops.assignments.filter((item) => item.status === 'open')
  const publicResources = ops.resources
  function verifyDemoResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedRegistration = registrationNumber.trim().toUpperCase()
    const scoreRows = publishedResults.flatMap((submission) => submission.scores.filter((score) => score.registrationNumber === normalizedRegistration && score.score !== null).map((score) => ({ submission, score })))
    const expectedCode = localDemoResultCode(normalizedRegistration)
    if (!scoreRows.length || resultCode.trim().toUpperCase() !== expectedCode) {
      setVerified(null)
      setResultError('We could not verify those details or find a published result. Check the registration number and code with the school.')
      return
    }
    const student = scoreRows[0].score
    setVerified({ studentName: student.studentName, registrationNumber: student.registrationNumber, classLabel: student.classLabel, subjects: scoreRows.map(({ submission, score }) => ({ subject: submission.subject, score: score.score ?? 0, maximum: submission.maxScore })) })
    setResultError('')
  }
  const theme = { '--public-school-primary': branding?.primaryColor ?? '#24643E', '--public-school-accent': branding?.accentColor ?? '#5B9B6B' } as React.CSSProperties
  return <main className="school-public-site" style={theme}>
    <header className="school-public-header"><a href="/" className="public-brand"><span className="public-mark">{branding?.logoUrl ? <img src={branding.logoUrl} alt="" /> : school.name.trim().slice(0, 2).toUpperCase()}</span><span><strong>{school.name}</strong><small>Official school information</small></span></a><span className="school-public-domain">{school.domain} · local demonstration</span></header>
    <section className="school-public-hero"><div><p className="section-kicker">WELCOME TO {school.name.toUpperCase()}</p><h1>A school community built for learning.</h1><p>School announcements, dates, assignments, learning resources and a secure way to check published results.</p></div><div className="school-photo-grid"><figure className="school-photo-primary">{media.frontPhoto ? <img src={media.frontPhoto} alt={`${school.name} front view`} /> : <div className="school-photo-placeholder"><Icon name="school" size={27} /><span>School front view</span></div>}<figcaption>Our school</figcaption></figure><figure className="school-photo-secondary">{media.campusPhoto ? <img src={media.campusPhoto} alt={`${school.name} campus`} /> : <div className="school-photo-placeholder"><Icon name="building" size={23} /><span>School campus</span></div>}<figcaption>Our campus</figcaption></figure></div></section>
    <section className="school-public-columns"><section className="panel school-public-panel"><div className="panel-header"><div><h2>School announcements</h2><p>Published school-wide notices</p></div></div>{notices.length ? notices.slice(0, 6).map((item) => <article className="school-public-row" key={item.id}><span className="school-public-bullet" /><div><strong>{item.title}</strong><p>{item.body}</p></div><time>{new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short' }).format(new Date(item.postedAt))}</time></article>) : <div className="table-empty"><h3>No public notices yet</h3><p>Published school-wide announcements will appear here.</p></div>}</section>
      <section className="panel school-public-panel"><div className="panel-header"><div><h2>Assignments</h2><p>Open assignments shared by the school</p></div></div>{publicAssignments.length ? publicAssignments.slice(0, 5).map((item) => <article className="school-public-row" key={item.id}><span className="school-public-bullet results-bullet" /><div><strong>{item.title}</strong><p>{item.subject} · {item.classLabel} · Due {new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${item.dueDate}T00:00:00`))}</p><p>{item.description}</p></div></article>) : <div className="table-empty"><h3>No open assignments</h3><p>School assignments will appear here when available.</p></div>}</section>
      <section className="panel school-public-panel"><div className="panel-header"><div><h2>Learning resources</h2><p>Resources shared by the school</p></div></div>{publicResources.length ? publicResources.slice(0, 5).map((item) => <article className="school-public-row" key={item.id}><span className="school-public-bullet" /><div><strong>{item.title}</strong><p>{item.category}{item.classLabel ? ` · ${item.classLabel}` : ''}</p><p>{item.summary}</p></div></article>) : <div className="table-empty"><h3>No resources posted</h3><p>School resources will appear here when available.</p></div>}</section>
      <section className="panel school-public-panel public-result-panel"><div className="panel-header"><div><h2>Check a published result</h2><p>Enter the student registration number and school-issued result code</p></div><span className="status-tag status-published"><i />Result access</span></div><form className="public-result-form" onSubmit={verifyDemoResult}><label className="field"><span>Student registration number</span><input required value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} placeholder="e.g. KS/26/003" /></label><label className="field"><span>Result code</span><input required value={resultCode} onChange={(event) => setResultCode(event.target.value.toUpperCase())} placeholder="Enter school-issued code" autoCapitalize="characters" /></label>{resultError && <div className="notice notice-error" role="alert">{resultError}</div>}<button className="button button-primary">Verify and view result</button>{school.slug === 'ks-demonstration' && <small className="public-demo-code-hint">Fictional local demo: KS/26/003 · KSD0026003</small>}</form>{verified && <div className="public-result-card" aria-live="polite"><div className="public-result-heading"><div><p className="section-kicker">PUBLISHED RESULT · LOCAL DEMO</p><h3>{verified.studentName}</h3><p>{verified.classLabel}</p></div><button className="button button-secondary button-small" type="button" onClick={() => window.print()}>Print result</button></div><p className="public-result-registration">Registration number <strong>{verified.registrationNumber}</strong></p><div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>Score</th><th>Maximum</th></tr></thead><tbody>{verified.subjects.map((item) => <tr key={item.subject}><td>{item.subject}</td><td>{item.score}</td><td>{item.maximum}</td></tr>)}</tbody></table></div></div>}</section>
    </section>
    <section className="school-public-approval"><div><p className="section-kicker">SCHOOL AUTHENTICATION</p><h2>Approved school documents</h2><p>School-issued documents use the principal’s signature and the official school stamp when supplied by the school.</p></div><div className="school-public-seals">{media.principalSignature ? <img src={media.principalSignature} alt="Principal signature" /> : <span>Principal signature</span>}{media.schoolStamp ? <img src={media.schoolStamp} alt="Official school stamp" /> : <span>School stamp</span>}</div></section>
    <footer className="public-footer"><span>{school.name}</span><span>School public information · local demonstration data</span></footer>
  </main>
}
