import { demoMode, requireSupabase } from './supabase'
import type { AppearanceMode } from './theme'

export type SchoolBranding = { schoolId: string; logoPath: string | null; logoUrl: string | null; primaryColor: string | null; secondaryColor: string | null; accentColor: string | null; appearance: AppearanceMode }
export type SchoolBrandingInput = Pick<SchoolBranding, 'logoPath' | 'primaryColor' | 'secondaryColor' | 'accentColor' | 'appearance'>

function demoKey(schoolId: string) { return `ks.demo.school-branding.${schoolId}` }
function validateColor(color: string | null) { return color === null || /^#[0-9a-f]{6}$/i.test(color) }

export async function loadSchoolBranding(schoolId: string): Promise<SchoolBranding> {
  if (demoMode) {
    try {
      const raw = window.localStorage.getItem(demoKey(schoolId))
      if (raw) return JSON.parse(raw) as SchoolBranding
    } catch { /* Use the neutral tenant fallback until the demo value is repaired. */ }
    return { schoolId, logoPath: null, logoUrl: null, primaryColor: null, secondaryColor: null, accentColor: null, appearance: 'system' }
  }
  const { data, error } = await requireSupabase().from('school_branding').select('school_id, logo_object_path, primary_color, secondary_color, accent_color, appearance').eq('school_id', schoolId).maybeSingle()
  if (error) throw error
  const path = data?.logo_object_path ?? null
  const logoUrl = path ? requireSupabase().storage.from('school-logos').getPublicUrl(path).data.publicUrl : null
  return { schoolId, logoPath: path, logoUrl, primaryColor: data?.primary_color ?? null, secondaryColor: data?.secondary_color ?? null, accentColor: data?.accent_color ?? null, appearance: (data?.appearance as AppearanceMode | undefined) ?? 'system' }
}

export async function uploadSchoolLogo(schoolId: string, file: File): Promise<{ path: string; url: string }> {
  const mimeTypes = ['image/png','image/jpeg','image/webp']
  if (!mimeTypes.includes(file.type)) throw new Error('Use a PNG, JPEG or WebP logo file.')
  if (file.size > 2 * 1024 * 1024) throw new Error('Logo files must be 2 MB or smaller.')
  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  if (demoMode) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('The logo file could not be read.'))
      reader.readAsDataURL(file)
    })
    const path = `${schoolId}/logo/demo.${extension}`
    const current = await loadSchoolBranding(schoolId)
    const next = { ...current, logoPath: path, logoUrl: dataUrl }
    window.localStorage.setItem(demoKey(schoolId), JSON.stringify(next))
    return { path, url: dataUrl }
  }
  const path = `${schoolId}/logo/${crypto.randomUUID()}.${extension}`
  const { error } = await requireSupabase().storage.from('school-logos').upload(path, file, { contentType: file.type, upsert: false, cacheControl: '3600' })
  if (error) throw error
  return { path, url: requireSupabase().storage.from('school-logos').getPublicUrl(path).data.publicUrl }
}

export async function saveSchoolBranding(schoolId: string, input: SchoolBrandingInput): Promise<SchoolBranding> {
  for (const color of [input.primaryColor, input.secondaryColor, input.accentColor]) if (!validateColor(color)) throw new Error('Use six-digit hexadecimal colours, for example #12355B.')
  if (demoMode) {
    const current = await loadSchoolBranding(schoolId)
    const next = { ...current, ...input, schoolId }
    window.localStorage.setItem(demoKey(schoolId), JSON.stringify(next))
    return next
  }
  const client = requireSupabase()
  const { error } = await client.from('school_branding').upsert({ school_id: schoolId, logo_object_path: input.logoPath, primary_color: input.primaryColor, secondary_color: input.secondaryColor, accent_color: input.accentColor, appearance: input.appearance, updated_at: new Date().toISOString() }, { onConflict: 'school_id' })
  if (error) throw error
  return loadSchoolBranding(schoolId)
}
