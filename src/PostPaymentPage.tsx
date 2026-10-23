import type { ReactNode } from 'react'
import './OrderTracker.css'

export function PostPaymentPage({ children }: { children: ReactNode }) {
  return <div className="site-shell post-payment-page">
    <a className="skip-link" href="#main-content">Skip to order tracking</a>
    <header className="post-payment-header"><div className="content-width">
      <a className="brand" href="#home" aria-label="TMC home"><span className="brand-mark" aria-hidden="true">tmc.</span><strong>TMC</strong></a>
      <span>Your pickup order</span>
      <a href="tel:+16478768813">Need help? (647) 876-8813</a>
    </div></header>
    <main id="main-content">{children}</main>
    <footer className="post-payment-footer content-width">TMC · Pickup only · America/Toronto<br />Sandbox testing · Live payments disabled</footer>
  </div>
}
