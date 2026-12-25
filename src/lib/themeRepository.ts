import { demoMode, requireSupabase } from './supabase'
import { defaultThemeSettings, isAppearanceMode, isPaletteId, type ThemeSettings } from './theme'

const storageKey = 'ks.demo.platform-theme.v1'

export async function loadPlatformThemeSettings(): Promise<ThemeSettings> {
  if (demoMode) {
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>
        if (isPaletteId(parsed.palette) && isAppearanceMode(parsed.appearance)) return { palette: parsed.palette, appearance: parsed.appearance }
      }
    } catch { /* Use the initial KS theme when local demo settings are unreadable. */ }
    return defaultThemeSettings
  }
  const { data, error } = await requireSupabase().from('platform_design_settings').select('palette, appearance').eq('singleton', true).single()
  if (error) throw error
  if (!isPaletteId(data.palette) || !isAppearanceMode(data.appearance)) throw new Error('Platform design settings contain an unsupported theme value.')
  return { palette: data.palette, appearance: data.appearance }
}

export async function savePlatformThemeSettings(settings: ThemeSettings): Promise<void> {
  if (!isPaletteId(settings.palette) || !isAppearanceMode(settings.appearance)) throw new Error('Choose a supported KS palette and appearance mode.')
  if (demoMode) {
    window.localStorage.setItem(storageKey, JSON.stringify(settings))
    return
  }
  const { error } = await requireSupabase().from('platform_design_settings').update({ palette: settings.palette, appearance: settings.appearance, updated_at: new Date().toISOString() }).eq('singleton', true)
  if (error) throw error
}
