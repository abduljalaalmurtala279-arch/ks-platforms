import { demoMode } from './supabase'

export type SchoolSiteMedia = {
  frontPhoto: string | null
  campusPhoto: string | null
  principalSignature: string | null
  schoolStamp: string | null
}

const emptyMedia: SchoolSiteMedia = { frontPhoto: null, campusPhoto: null, principalSignature: null, schoolStamp: null }
const keyFor = (schoolId: string) => `ks.demo.school-site-media.${schoolId}.v1`

export function loadSchoolSiteMedia(schoolId: string): SchoolSiteMedia {
  if (!demoMode || typeof window === 'undefined') return emptyMedia
  try { return { ...emptyMedia, ...JSON.parse(window.localStorage.getItem(keyFor(schoolId)) || '{}') as Partial<SchoolSiteMedia> } }
  catch { return emptyMedia }
}

export function saveSchoolSiteMedia(schoolId: string, media: SchoolSiteMedia) {
  if (!demoMode || typeof window === 'undefined') throw new Error('School site media storage is available in the local demonstration only.')
  window.localStorage.setItem(keyFor(schoolId), JSON.stringify(media))
}
