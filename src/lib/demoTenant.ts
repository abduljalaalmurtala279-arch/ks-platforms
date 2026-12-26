export type DemoTenant = { schoolId: string; name: string; slug: string; domain: string }
const key = 'ks.demo.current-tenant.v1'
export const defaultDemoTenant: DemoTenant = { schoolId: 'demo-school', name: 'KS Demonstration School', slug: 'ks-demonstration', domain: 'ks-demo.school.example.ng' }

export function loadCurrentDemoTenant(): DemoTenant {
  if (typeof window === 'undefined') return defaultDemoTenant
  try { return { ...defaultDemoTenant, ...JSON.parse(window.localStorage.getItem(key) || '{}') as Partial<DemoTenant> } }
  catch { return defaultDemoTenant }
}

export function saveCurrentDemoTenant(tenant: DemoTenant) {
  if (typeof window !== 'undefined') window.localStorage.setItem(key, JSON.stringify(tenant))
}
