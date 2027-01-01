import { demoMode, requireSupabase } from './supabase'
import { loadCurrentDemoTenant, saveCurrentDemoTenant } from './demoTenant'
import { loadDemoPlatformState, saveDemoPlatformState } from './demoOperations'

const schoolCodePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function normalizeSchoolCode(value: string) {
  return value.trim().toLowerCase()
}

export function validateSchoolCode(value: string) {
  const code = normalizeSchoolCode(value)
  if (code.length > 60 || !schoolCodePattern.test(code)) {
    throw new Error('Use lowercase letters and numbers, with single hyphens between words. The code can be up to 60 characters.')
  }
  return code
}

function getDemoTenant(schoolId: string) {
  const current = loadCurrentDemoTenant()
  if (current.schoolId === schoolId) return current
  const slug = schoolId === 'demo-school' ? 'ks-demonstration' : schoolId.replace(/^demo-school-/, '')
  const school = loadDemoPlatformState().schools.find((item) => item.slug === slug)
  if (school) return { schoolId, name: school.name, slug: school.slug, domain: school.domain }
  throw new Error('The school code is unavailable in this demonstration workspace.')
}

export async function loadSchoolCode(schoolId: string) {
  if (demoMode) return getDemoTenant(schoolId).slug
  const { data, error } = await requireSupabase().from('schools').select('slug').eq('id', schoolId).single()
  if (error) throw error
  return data.slug
}

export async function updateSchoolCode(schoolId: string, value: string) {
  const code = validateSchoolCode(value)
  if (demoMode) {
    const current = getDemoTenant(schoolId)
    const domain = `${code}.school.example.ng`
    saveCurrentDemoTenant({ ...current, slug: code, domain })
    const state = loadDemoPlatformState()
    saveDemoPlatformState({ ...state, schools: state.schools.map((school) => school.slug === current.slug ? { ...school, slug: code, domain } : school) })
    return code
  }
  const { data, error } = await requireSupabase().rpc('update_my_school_code', { p_school_id: schoolId, p_new_code: code })
  if (error) throw error
  return String(data)
}

