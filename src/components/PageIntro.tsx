import type { ReactNode } from 'react'

export function PageIntro({ kicker, title, subtitle, action }: { kicker: string; title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="page-intro"><div><p className="section-kicker">{kicker}</p><h1>{title}</h1>{subtitle && <p className="page-subtitle">{subtitle}</p>}</div>{action && <div className="page-intro-action">{action}</div>}</div>
}
