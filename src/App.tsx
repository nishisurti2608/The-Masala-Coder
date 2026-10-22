import { useEffect, useState } from 'react'
import './App.css'

type HealthState = 'checking' | 'available' | 'unavailable'

function App() {
  const [health, setHealth] = useState<HealthState>('checking')

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/health', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('API health check failed')
        return response.json() as Promise<{ status: string }>
      })
      .then((data) => setHealth(data.status === 'ok' ? 'available' : 'unavailable'))
      .catch(() => {
        if (!controller.signal.aborted) setHealth('unavailable')
      })

    return () => controller.abort()
  }, [])

  return (
    <main className="page-shell">
      <header className="site-header">
        <a className="brand" href="#home" aria-label="TMC home">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span className="brand-name">TMC</span>
        </a>
        <a className="header-phone" href="tel:+16478768813">Call (647) 876-8813</a>
      </header>

      <section className="hero" id="home" aria-labelledby="hero-title">
        <p className="eyebrow">THE MASALA ORDER · MISSISSAUGA</p>
        <h1 id="hero-title">Good food.<br /><span>Picked up fresh.</span></h1>
        <p className="hero-copy">
          We’re getting online pickup ordering ready. Until it launches, call us and we’ll take your order.
        </p>
        <a className="primary-action" href="tel:+16478768813">Call to order <span aria-hidden="true">↗</span></a>
        <div className="service-note">
          <span className={`status-dot status-dot--${health}`} aria-hidden="true" />
          <span>{health === 'available' ? 'TMC website is online' : health === 'checking' ? 'Connecting to TMC' : 'Online ordering is not available yet'}</span>
        </div>
      </section>

      <section className="details" aria-label="Restaurant information">
        <article className="detail-card">
          <span className="detail-label">PICKUP ADDRESS</span>
          <p>1725 Matheson Blvd, Unit #3<br />Mississauga, ON L4W 1Z1</p>
          <a href="https://maps.google.com/?q=1725+Matheson+Blvd+Unit+3+Mississauga+ON+L4W+1Z1" target="_blank" rel="noreferrer">Get directions <span aria-hidden="true">↗</span></a>
        </article>
        <article className="detail-card">
          <span className="detail-label">HOURS</span>
          <p>Monday–Saturday<br />10:00 a.m.–1:00 a.m.</p>
          <p>Sunday<br />11:00 a.m.–1:00 a.m.</p>
        </article>
      </section>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} TMC · The Masala Order</span>
        <span>Made for pickup in Mississauga</span>
      </footer>
    </main>
  )
}

export default App
