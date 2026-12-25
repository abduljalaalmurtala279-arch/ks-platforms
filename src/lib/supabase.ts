import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey)
export const demoMode = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true'
export const supabase = supabaseConfigured && !demoMode
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured for this runtime.')
  return supabase
}
