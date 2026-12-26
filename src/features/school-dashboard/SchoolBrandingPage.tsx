import { useEffect, useState, type ChangeEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { loadSchoolBranding, saveSchoolBranding, uploadSchoolLogo, type SchoolBranding } from '../../lib/schoolBrandingRepository'
import type { AppearanceMode } from '../../lib/theme'
import { demoMode } from '../../lib/supabase'
import { loadSchoolSiteMedia, saveSchoolSiteMedia, type SchoolSiteMedia } from '../../lib/schoolSiteMedia'

type Props = { schoolId: string; schoolName: string; canManage: boolean; onSaved: (branding: SchoolBranding) => void; onNavigate: (path: string) => void }
const mediaLabels: Array<{ key: keyof SchoolSiteMedia; label: string; hint: string }> = [
  { key: 'frontPhoto', label: 'School front view', hint: 'Main entrance or front of the school.' },
  { key: 'campusPhoto', label: 'School campus view', hint: 'A second school building or campus view.' },
  { key: 'principalSignature', label: 'Principal signature', hint: 'Shown on school-issued public documents.' },
  { key: 'schoolStamp', label: 'School stamp', hint: 'Shown with the principal signature.' },
]
export function SchoolBrandingPage({ schoolId, schoolName, canManage, onSaved, onNavigate }: Props) {
  const [branding, setBranding] = useState<SchoolBranding | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [siteMedia, setSiteMedia] = useState<SchoolSiteMedia>({ frontPhoto: null, campusPhoto: null, principalSignature: null, schoolStamp: null })
  useEffect(() => {
    let active = true
    setSiteMedia(loadSchoolSiteMedia(schoolId))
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
  function uploadSiteMedia(key: keyof SchoolSiteMedia, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError(''); setNotice('')
    if (!file.type.startsWith('image/')) { setError('Choose an image file.'); return }
    if (file.size > 1_000_000) { setError('Each school page image must be 1 MB or smaller in this local preview.'); return }
    const reader = new FileReader()
    reader.onload = () => { if (typeof reader.result === 'string') setSiteMedia((current) => ({ ...current, [key]: reader.result as string })) }
    reader.onerror = () => setError('This image could not be read. Choose another file.')
    reader.readAsDataURL(file)
  }
  function removeSiteMedia(key: keyof SchoolSiteMedia) { setSiteMedia((current) => ({ ...current, [key]: null })) }
  async function save() {
    if (!branding) return
    setSaving(true); setError(''); setNotice('')
    try { const saved = await saveSchoolBranding(schoolId, branding); if (demoMode) saveSchoolSiteMedia(schoolId, siteMedia); setBranding(saved); onSaved(saved); setNotice(demoMode ? 'School branding and public page images saved for this school in the local demo.' : 'School branding saved and applied. Public photo, signature and stamp storage needs a secure storage policy.') }
    catch { setError('Branding could not be saved. Check your school settings permission and try again.') }
    finally { setSaving(false) }
  }

  if (loading) return <div className="page-content"><div className="table-loading"><span className="spinner" /> Loading school branding.</div></div>
  if (!branding) return <div className="page-content"><div className="notice notice-error" role="alert">{error || 'School branding is unavailable.'}</div></div>
  const color = (key: 'primaryColor' | 'secondaryColor' | 'accentColor', fallback: string) => branding[key] ?? fallback
  return <div className="page-content"><PageIntro kicker="SCHOOL IDENTITY" title="Branding & appearance" subtitle={`Configure the independent identity for ${schoolName}.`} action={<button className="button button-secondary" onClick={() => onNavigate(`/site/${schoolId === 'demo-school' ? 'ks-demonstration' : schoolId.replace(/^demo-school-/, '')}`)}><Icon name="arrow" size={15} /> Open public school page</button>} />
    {demoMode && <div className="notice notice-soft" role="status"><Icon name="info" size={16} />Local demo mode: each demo school’s branding is stored separately in this browser.</div>}
    {!canManage && <div className="notice notice-soft" role="status">You can preview this school’s branding. A school settings permission is required to upload or save changes.</div>}
    {error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}
    <div className="branding-layout"><section className="panel branding-form-panel"><div className="panel-header"><div><h2>School identity</h2><p>Only this school’s workspace uses these settings.</p></div></div><div className="branding-form">
      <div className="branding-logo-control"><div className="branding-logo-preview">{branding.logoUrl ? <img src={branding.logoUrl} alt={`${schoolName} logo preview`} /> : <span>{schoolName.slice(0,1).toUpperCase()}</span>}</div><div><strong>Official school logo</strong><p>PNG, JPEG or WebP. Maximum 2 MB. This is a public brand asset.</p>{canManage && <label className="button button-secondary upload-logo-button">{uploading ? 'Uploading…' : <><Icon name="folder" size={15} /> Upload logo</>}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={(event) => void upload(event)} /></label>}</div></div>
      <div className="branding-color-grid">{([['primaryColor','Primary colour','#1D6A42'],['secondaryColor','Secondary colour','#1C3526'],['accentColor','Accent colour','#72A47A']] as const).map(([key,label,fallback]) => <label className="branding-color-field" key={key}><span className="color-swatch" style={{ backgroundColor: color(key, fallback) }} /><span><strong>{label}</strong><small>{color(key, fallback)}</small></span><input type="color" aria-label={label} disabled={!canManage} value={color(key, fallback)} onChange={(event) => setColor(key, event.target.value)} /></label>)}</div>
      <label className="field branding-appearance"><span>Appearance</span><select disabled={!canManage} value={branding.appearance} onChange={(event) => setBranding({ ...branding, appearance: event.target.value as AppearanceMode })}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
    </div></section><section className="panel branding-preview-panel"><div className="panel-header"><div><h2>Live preview</h2><p>School management and student portal identity</p></div></div><div className="school-brand-preview" style={{ '--school-preview-primary': color('primaryColor','#1D6A42'), '--school-preview-secondary': color('secondaryColor','#1C3526'), '--school-preview-accent': color('accentColor','#72A47A') } as React.CSSProperties}><div className="school-brand-preview-top"><div className="school-brand-preview-logo">{branding.logoUrl ? <img src={branding.logoUrl} alt="" /> : <span>{schoolName.slice(0,1).toUpperCase()}</span>}</div><strong>{schoolName}</strong><span>Student portal</span></div><div className="school-brand-preview-card"><small>STUDENT DASHBOARD</small><h3>Welcome back</h3><p>Your school’s identity is shown throughout the portal and reports.</p><button>Open my results</button><div><b>Current class</b><span>Class information</span></div></div></div></section></div>
    <section className="panel school-site-assets"><div className="panel-header"><div><h2>Public school page</h2><p>School photos and approval marks appear on this school’s public page and in its student experience.</p></div><span className="status-tag status-pending"><i />{demoMode ? 'Local preview' : 'Secure storage needed'}</span></div><div className="school-site-asset-grid">{mediaLabels.map((item) => <article className="school-site-asset" key={item.key}><div className="school-site-asset-preview">{siteMedia[item.key] ? <img src={siteMedia[item.key] ?? undefined} alt={`${item.label} preview`} /> : <span><Icon name={item.key.includes('Signature') ? 'report' : 'school'} size={22} /></span>}</div><div className="school-site-asset-copy"><strong>{item.label}</strong><small>{item.hint}</small>{canManage && demoMode && <label className="button button-secondary button-small">{siteMedia[item.key] ? 'Replace image' : 'Upload image'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadSiteMedia(item.key, event)} /></label>}{siteMedia[item.key] && canManage && demoMode && <button className="text-button" onClick={() => removeSiteMedia(item.key)}>Remove image</button>}{canManage && !demoMode && <small className="field-help">Upload becomes available after private school file storage policies are installed.</small>}</div></article>)}</div></section>
    {canManage && <button className="button button-primary branding-save" onClick={() => void save()} disabled={saving || uploading}>{saving ? 'Saving…' : <><Icon name="check" size={15} /> Save and apply branding</>}</button>}
  </div>
}
