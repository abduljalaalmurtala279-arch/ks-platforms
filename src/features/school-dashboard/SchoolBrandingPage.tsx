import { useEffect, useState, type ChangeEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../dashboard/DashboardPage'
import { loadSchoolBranding, saveSchoolBranding, uploadSchoolLogo, type SchoolBranding } from '../../lib/schoolBrandingRepository'
import type { AppearanceMode } from '../../lib/theme'
import { demoMode } from '../../lib/supabase'

type Props = { schoolId: string; schoolName: string; canManage: boolean; onSaved: (branding: SchoolBranding) => void }
export function SchoolBrandingPage({ schoolId, schoolName, canManage, onSaved }: Props) {
  const [branding, setBranding] = useState<SchoolBranding | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    void loadSchoolBranding(schoolId).then((value) => { if (active) { setBranding(value); onSaved(value) } }).catch(() => { if (active) setError('School branding could not be loaded. Check your school settings permission and database migration.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [schoolId, onSaved])

  function setColor(key: 'primaryColor' | 'secondaryColor' | 'accentColor', value: string) {
    if (branding) setBranding({ ...branding, [key]: value })
  }
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !branding) return
    setUploading(true); setError(''); setNotice('')
    try { const logo = await uploadSchoolLogo(schoolId, file); setBranding({ ...branding, logoPath: logo.path, logoUrl: logo.url }); setNotice('Logo uploaded. Save the branding to apply it.') }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Logo upload failed.') }
    finally { setUploading(false) }
  }
  async function save() {
    if (!branding) return
    setSaving(true); setError(''); setNotice('')
    try { const saved = await saveSchoolBranding(schoolId, branding); setBranding(saved); onSaved(saved); setNotice(demoMode ? 'Saved in this browser’s school demo only.' : 'School branding saved and applied.') }
    catch { setError('Branding could not be saved. Check your school settings permission and try again.') }
    finally { setSaving(false) }
  }

  if (loading) return <div className="page-content"><div className="table-loading"><span className="spinner" /> Loading school branding.</div></div>
  if (!branding) return <div className="page-content"><div className="notice notice-error" role="alert">{error || 'School branding is unavailable.'}</div></div>
  const color = (key: 'primaryColor' | 'secondaryColor' | 'accentColor', fallback: string) => branding[key] ?? fallback
  return <div className="page-content"><PageIntro kicker="SCHOOL IDENTITY" title="Branding & appearance" subtitle={`Configure the independent identity for ${schoolName}.`} />
    {demoMode && <div className="notice notice-soft" role="status"><Icon name="info" size={16} />Local demo mode: each demo school’s branding is stored separately in this browser.</div>}
    {!canManage && <div className="notice notice-soft" role="status">You can preview this school’s branding. A school settings permission is required to upload or save changes.</div>}
    {error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}
    <div className="branding-layout"><section className="panel branding-form-panel"><div className="panel-header"><div><h2>School identity</h2><p>Only this school’s workspace uses these settings.</p></div></div><div className="branding-form">
      <div className="branding-logo-control"><div className="branding-logo-preview">{branding.logoUrl ? <img src={branding.logoUrl} alt={`${schoolName} logo preview`} /> : <span>{schoolName.slice(0,1).toUpperCase()}</span>}</div><div><strong>Official school logo</strong><p>PNG, JPEG or WebP. Maximum 2 MB. This is a public brand asset.</p>{canManage && <label className="button button-secondary upload-logo-button">{uploading ? 'Uploading…' : <><Icon name="folder" size={15} /> Upload logo</>}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(event) => void upload(event)} /></label>}</div></div>
      <div className="branding-color-grid">{([['primaryColor','Primary colour','#56616B'],['secondaryColor','Secondary colour','#293139'],['accentColor','Accent colour','#9E7C45']] as const).map(([key,label,fallback]) => <label className="branding-color-field" key={key}><span className="color-swatch" style={{ backgroundColor: color(key, fallback) }} /><span><strong>{label}</strong><small>{color(key, fallback)}</small></span><input type="color" aria-label={label} disabled={!canManage} value={color(key, fallback)} onChange={(event) => setColor(key, event.target.value)} /></label>)}</div>
      <label className="field branding-appearance"><span>Appearance</span><select disabled={!canManage} value={branding.appearance} onChange={(event) => setBranding({ ...branding, appearance: event.target.value as AppearanceMode })}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
      {canManage && <button className="button button-primary branding-save" onClick={() => void save()} disabled={saving || uploading}>{saving ? 'Saving…' : <><Icon name="check" size={15} /> Save and apply</>}</button>}
    </div></section><section className="panel branding-preview-panel"><div className="panel-header"><div><h2>Live preview</h2><p>School management and student portal identity</p></div></div><div className="school-brand-preview" style={{ '--school-preview-primary': color('primaryColor','#56616B'), '--school-preview-secondary': color('secondaryColor','#293139'), '--school-preview-accent': color('accentColor','#9E7C45') } as React.CSSProperties}><div className="school-brand-preview-top"><div className="school-brand-preview-logo">{branding.logoUrl ? <img src={branding.logoUrl} alt="" /> : <span>{schoolName.slice(0,1).toUpperCase()}</span>}</div><strong>{schoolName}</strong><span>Student portal</span></div><div className="school-brand-preview-card"><small>STUDENT DASHBOARD</small><h3>Welcome back</h3><p>Your school’s identity is shown throughout the portal and reports.</p><button>Open my results</button><div><b>Current class</b><span>Class information</span></div></div></div></section></div>
  </div>
}
