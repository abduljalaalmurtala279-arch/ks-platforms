type AreaCardProps = {
  eyebrow: string
  title: string
  description: string
  icon: string
  tone: 'forest' | 'mint' | 'gold'
  status: string
}

function AreaCard({ eyebrow, title, description, icon, tone, status }: AreaCardProps) {
  return (
    <article className="area-card">
      <div className={`area-icon ${tone}`} aria-hidden="true">{icon}</div>
      <div className="area-copy">
        <p className="eyebrow">{eyebrow}</p>
        <h3>{title}</h3>
        <p className="card-description">{description}</p>
      </div>
      <span className="status-pill"><span />{status}</span>
    </article>
  )
}

export default function App() {
  return (
    <div className="page-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="KS School Management Platform home">
          <span className="brand-mark">KS</span>
          <span className="brand-name">KS<span>School Management</span></span>
        </a>
        <div className="topbar-right">
          <span className="pilot-label"><span />Platform workspace</span>
          <button className="help-button" type="button" aria-label="Help">?</button>
        </div>
      </header>

      <main id="home">
        <section className="welcome-section">
          <div className="welcome-copy">
            <p className="section-kicker">KS SCHOOL MANAGEMENT PLATFORM</p>
            <h1>One platform for<br /><span>every school day.</span></h1>
            <p className="welcome-text">A clear, connected workspace for school teams, students, and the people supporting them.</p>
          </div>
          <div className="welcome-art" aria-hidden="true">
            <div className="art-sun" />
            <div className="art-page page-back" />
            <div className="art-page page-front"><i /><i /><i /><b /></div>
            <div className="art-leaf leaf-one" /><div className="art-leaf leaf-two" />
          </div>
        </section>

        <section className="areas-section" aria-labelledby="areas-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">YOUR WORKSPACES</p>
              <h2 id="areas-title">Choose a workspace</h2>
            </div>
            <p className="section-aside">Access is designed around your role and school.</p>
          </div>
          <div className="area-grid">
            <AreaCard eyebrow="PLATFORM OPERATIONS" title="Platform Super Admin" description="Private controls for platform-level administration." icon="⌘" tone="forest" status="Private" />
            <AreaCard eyebrow="SCHOOL OPERATIONS" title="School Management" description="Manage school records, results, finance, and communication." icon="▤" tone="mint" status="School workspace" />
            <AreaCard eyebrow="LEARNING COMMUNITY" title="Student Portal" description="A connected portal for students in their school." icon="✳" tone="gold" status="School linked" />
          </div>
        </section>

        <section className="foundation-note" aria-label="Platform foundations">
          <div className="foundation-icon">✓</div>
          <div>
            <h2>Built with school privacy in mind</h2>
            <p>Each school’s data will be protected by tenant-aware access rules and database-level policies.</p>
          </div>
          <span className="foundation-tag">SUPABASE · ROW LEVEL SECURITY</span>
        </section>
      </main>

      <footer className="footer"><span>KS School Management Platform</span><span>Designed for Nigerian schools</span></footer>
    </div>
  )
}
