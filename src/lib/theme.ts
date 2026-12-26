export type PaletteId = 'graphite-cobalt' | 'charcoal-teal' | 'navy-gold' | 'forest-green'
export type AppearanceMode = 'light' | 'dark' | 'system'
export type ThemeSettings = { palette: PaletteId; appearance: AppearanceMode }
export type PaletteTokens = {
  canvas: string; surface: string; ink: string; muted: string; border: string
  primary: string; primaryHover: string; secondary: string; accent: string; selected: string
}

export const defaultThemeSettings: ThemeSettings = { palette: 'forest-green', appearance: 'system' }

export const palettes: Record<PaletteId, { label: string; description: string; tokens: PaletteTokens }> = {
  'graphite-cobalt': {
    label: 'Graphite, Cobalt & Silver',
    description: 'Modern, confident and technology-oriented.',
    tokens: { canvas: '#F4F6F8', surface: '#FFFFFF', ink: '#20252D', muted: '#68717C', border: '#C5CCD5', primary: '#2457C5', primaryHover: '#5686E8', secondary: '#343B46', accent: '#5686E8', selected: '#EAF0FC' },
  },
  'charcoal-teal': {
    label: 'Charcoal, Teal & Champagne',
    description: 'Mature, refined and distinctive.',
    tokens: { canvas: '#F3F0E9', surface: '#FFFFFF', ink: '#191F23', muted: '#657276', border: '#D9D4C9', primary: '#087F83', primaryHover: '#35B6AE', secondary: '#303B40', accent: '#C6A66B', selected: '#E6F4F2' },
  },
  'navy-gold': {
    label: 'Navy, Gold & Warm Off-white',
    description: 'Trustworthy, serious and institutional. KS initial default.',
    tokens: { canvas: '#FAF8F3', surface: '#FFFFFF', ink: '#1C2420', muted: '#66716A', border: '#E4E0D6', primary: '#12355B', primaryHover: '#1E4C7D', secondary: '#1C2420', accent: '#E0A526', selected: '#EDF2F7' },
  },
  'forest-green': {
    label: 'Forest Green & White',
    description: 'A calm, professional school workspace with deep green accents.',
    tokens: { canvas: '#F7FAF7', surface: '#FFFFFF', ink: '#1C3526', muted: '#68786C', border: '#E1EAE2', primary: '#1D6A42', primaryHover: '#155433', secondary: '#183C27', accent: '#72A47A', selected: '#EAF4EC' },
  },
}

export const semanticColors = {
  finance: { paid: '#1F7A4D', pending: '#B7791F', overdue: '#B42318', refunded: '#56657A', unverified: '#7A4F9A' },
  results: { submitted: '#2563A6', pendingReview: '#B7791F', returned: '#A34734', approved: '#18794E', published: '#12355B', unpublished: '#66716A' },
  notification: { success: '#1F7A4D', information: '#2563A6', warning: '#B7791F', error: '#B42318' },
} as const

export function isPaletteId(value: unknown): value is PaletteId {
  return value === 'graphite-cobalt' || value === 'charcoal-teal' || value === 'navy-gold' || value === 'forest-green'
}

export function isAppearanceMode(value: unknown): value is AppearanceMode {
  return value === 'light' || value === 'dark' || value === 'system'
}
