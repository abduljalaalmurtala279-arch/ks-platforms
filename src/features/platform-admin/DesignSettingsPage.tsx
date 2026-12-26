import { useEffect, useState } from 'react'
import { PageIntro } from '../../components/PageIntro'
import { Icon } from '../../components/Icon'
import { demoMode } from '../../lib/supabase'
import { loadPlatformThemeSettings, savePlatformThemeSettings } from '../../lib/themeRepository'
import { defaultThemeSettings, palettes, semanticColors, type AppearanceMode, type PaletteId, type ThemeSettings } from '../../lib/theme'

type Props = { onSaved: (settings: ThemeSettings) => void }
const paletteIds: PaletteId[] = ['forest-green','graphite-cobalt','charcoal-teal','navy-gold']

export function DesignSettingsPage({ onSaved }: Props) {
  const [settings, setSettings] = useState<ThemeSettings>(defaultThemeSettings)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  useEffect(() => {
    let active = true
    void loadPlatformThemeSettings().then((loaded) => { if (active) { setSettings(loaded); onSaved(loaded) } }).catch(() => { if (active) setError('Platform theme settings are unavailable. Check the migration and your platform administrator access.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [onSaved])

  async function save() {
    setSaving(true); setError(''); setSuccess('')
    try { await savePlatformThemeSettings(settings); onSaved(settings); setSuccess(demoMode ? 'Saved in this browser’s local demo only.' : 'KS Platform appearance saved.'); }
    catch { setError('The appearance could not be saved. Check the platform settings table and administrator access.') }
    finally { setSaving(false) }
  }

  return <div className="page-content design-settings-page">
    <PageIntro kicker="KS CREATOR · DESIGN SYSTEM" title="Platform appearance" subtitle="Compare the KS palettes on the same interface, then choose a platform theme. School branding is configured separately." />
    <div className="design-toolbar"><div><strong>Palette comparison</strong><small>Palette changes apply to the private KS Creator workspace only.</small></div><label className="field appearance-select"><span>Appearance</span><select value={settings.appearance} onChange={(event) => setSettings({ ...settings, appearance: event.target.value as AppearanceMode })}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label></div>
    {demoMode && <div className="notice notice-soft" role="status"><Icon name="info" size={16} />Local demo mode: saving stores this platform preview in this browser. No Supabase record is changed.</div>}
    {error && <div className="notice notice-error" role="alert">{error}</div>}{success && <div className="notice notice-success" role="status">{success}</div>}
    <div className="palette-comparison" aria-label="Compare KS palettes">{paletteIds.map((id) => {
      const palette = palettes[id]
      const selected = settings.palette === id
      return <article className={`palette-option ${selected ? 'palette-option-selected' : ''}`} key={id}>
        <button className="palette-select" aria-pressed={selected} onClick={() => { setSettings({ ...settings, palette: id }); setSuccess('') }}><span className={`palette-radio ${selected ? 'checked' : ''}`}>{selected && <Icon name="check" size={12} />}</span><span><strong>{palette.label}</strong><small>{palette.description}</small></span>{id === 'forest-green' && <em>KS default</em>}</button>
        <PalettePreview paletteId={id} />
      </article>
    })}</div>
    <div className="design-save-row"><p>School workspaces and student portals will use each school’s own saved branding and appearance preference.</p><button className="button button-primary" disabled={loading || saving} onClick={() => void save()}>{saving ? 'Saving…' : <><Icon name="check" size={15} /> Save platform appearance</>}</button></div>
  </div>
}

function PalettePreview({ paletteId }: { paletteId: PaletteId }) {
  const token = palettes[paletteId].tokens
  return <div className="palette-preview" style={{ '--preview-canvas': token.canvas, '--preview-surface': token.surface, '--preview-ink': token.ink, '--preview-muted': token.muted, '--preview-border': token.border, '--preview-primary': token.primary, '--preview-hover': token.primaryHover, '--preview-secondary': token.secondary, '--preview-accent': token.accent, '--preview-selected': token.selected } as React.CSSProperties}>
    <header className="preview-top"><span className="preview-logo">KS</span><b>KS Creator</b><span className="preview-top-spacer" /><span className="preview-user-dot">KS</span></header>
    <div className="preview-layout"><aside className="preview-sidebar"><strong>KS PLATFORM</strong><span className="preview-nav-active">◧ Overview</span><span>▤ Schools</span><span>◷ Subscriptions</span><span>◉ Reports</span><span>⚙ Design settings</span></aside>
      <div className="preview-main"><div className="preview-heading"><div><small>PLATFORM OVERVIEW</small><h3>School management</h3></div><button className="preview-button">Create school</button></div>
        <div className="preview-metrics"><div><small>Schools</small><b>128</b></div><div><small>Subscriptions</small><b>96 active</b></div><div><small>Renewals</small><b>7 due</b></div></div>
        <div className="preview-section-title">School directory <span>Search schools…</span></div><div className="preview-table"><div className="preview-table-head"><span>School</span><span>Plan</span><span>Status</span></div><div><strong>Northfield Academy</strong><span>Standard</span><span className="preview-state preview-state-live">Active</span></div><div><strong>Demo Community School</strong><span>Trial</span><span className="preview-state preview-state-pending">Renewal due</span></div></div>
        <div className="preview-lower"><div className="preview-student"><div className="preview-section-title">Student profile</div><b>Amara Okafor</b><small>JSS2 · Northfield Academy</small><span>Registration KS-1042</span></div><div className="preview-finance"><div className="preview-section-title">Payment records</div><div><span>School fees</span><b style={{ color: semanticColors.finance.paid }}>Paid</b></div><div><span>Exam fee</span><b style={{ color: semanticColors.finance.pending }}>Pending</b></div><div><span>Balance</span><b style={{ color: semanticColors.finance.overdue }}>Overdue</b></div><div><span>Adjustment</span><b style={{ color: semanticColors.finance.refunded }}>Refunded</b></div><div><span>Manual receipt</span><b style={{ color: semanticColors.finance.unverified }}>Unverified</b></div></div></div>
        <div className="preview-result-row"><span>Results status</span><b style={{ color: semanticColors.results.submitted }}>Submitted</b><b style={{ color: semanticColors.results.pendingReview }}>Pending review</b><b style={{ color: semanticColors.results.returned }}>Returned</b><b style={{ color: semanticColors.results.approved }}>Approved</b><b style={{ color: semanticColors.results.published }}>Published</b><b style={{ color: semanticColors.results.unpublished }}>Unpublished</b></div>
        <div className="preview-notices"><span>Success</span><span>Information</span><span>Warning</span><span>Error</span></div>
      </div>
    </div>
  </div>
}
