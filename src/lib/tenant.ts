export type SchoolDomain = {
  schoolId: string
  hostname: string
  schoolName: string
  logoUrl?: string | null
  status?: 'active' | 'restricted' | 'suspended'
}

export function normalizeHostname(input: string): string | null {
  const candidate = input.trim().toLowerCase()
  if (!candidate) return null

  try {
    const url = new URL(candidate.includes('://') ? candidate : `https://${candidate}`)
    const hostname = url.hostname.replace(/\.$/, '')
    if (!hostname || hostname.includes('..') || hostname.length > 253) return null
    if (hostname !== 'localhost' && !/^\[[\da-f:]+\]$/i.test(hostname)) {
      const labels = hostname.split('.')
      if (labels.some((label) => !label || label.length > 63 || !/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label))) return null
    }
    return hostname
  } catch {
    return null
  }
}

/** A host must match a verified domain record exactly; no client-side slug guessing. */
export function findSchoolForHost(host: string, domains: SchoolDomain[]): SchoolDomain | null {
  const hostname = normalizeHostname(host)
  if (!hostname) return null
  return domains.find((item) => normalizeHostname(item.hostname) === hostname) ?? null
}

export function isSchoolAccessible(status: SchoolDomain['status']): boolean {
  return status === undefined || status === 'active' || status === 'restricted'
}
