import { useEffect, useState } from 'react'
import { kitchenTime } from './kitchenHistory'

type Mail = { id: string; order_number: string; event: string; recipient: string; state: string; created_at: string; submitted_at: string | null; attempts: number; last_error: string | null; preview: { subject: string; text: string } }
type MailData = { mode: string; configured: boolean; jobs: Mail[]; hasMore: boolean }
const labels: Record<string,string> = { pending: 'Waiting to send', sending: 'Sending', submitted: 'Submitted to provider', failed: 'Needs sender setup', review_required: 'Needs manual review' }
export function KitchenEmails({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [data, setData] = useState<MailData | null>(null)
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`/api/kitchen/email?page=${page}`, { cache:'no-store', signal:controller.signal })
        if (response.status === 401) { onSessionExpired(); return }
        const value = await response.json()
        if (!response.ok) throw new Error(value.error ?? 'Email queue unavailable.')
        if (!controller.signal.aborted) { setData(value); setError('') }
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Email queue unavailable.') }
    }
    void load()
    const timer = setInterval(() => { void load() }, 10000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [page,revision,onSessionExpired])
  const retry = async () => {
    setBusy(true)
    try {
      const response = await fetch('/api/kitchen/email/process', { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}' })
      if (response.status === 401) { onSessionExpired(); return }
      if (!response.ok) throw new Error('Could not process queued email. Check sender setup.')
      setRevision(value => value + 1)
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not process email.') }
    finally { setBusy(false) }
  }
  return <section className="kitchen-email-page"><div className="history-heading"><div><h2>Customer email updates</h2><p>Order accepted, preparing and ready updates. Messages are saved with each confirmed change so an email failure cannot erase an order.</p></div><button className="kitchen-secondary" type="button" onClick={() => setRevision(value => value + 1)}>Refresh emails</button></div>
    <div className="kitchen-email-notice"><strong>{data?.configured ? 'Test email sending configured' : 'Email previews only — sender setup needed'}</strong><p>{data?.configured ? 'Sandbox messages go only to your configured test recipient. Submitted means the email provider accepted the request; it does not confirm inbox delivery.' : 'Order emails are saved here, but no message is sent until a test email provider and recipient are configured.'}</p>{data?.configured && <button type="button" className="button-dark" disabled={busy} onClick={() => void retry()}>{busy ? 'Processing…' : 'Process waiting email'}</button>}</div>
    {error && <p role="alert" className="kitchen-error">{error}</p>}
    {!data && !error && <p role="status">Loading emails…</p>}
    {data && <><div className="kitchen-mail-list">{data.jobs.length === 0 ? <div className="kitchen-empty"><h3>No order emails yet</h3><p>New verified payments and kitchen status changes will create email updates here. Past orders are not emailed automatically.</p></div> : data.jobs.map(job => <details className="kitchen-mail" key={job.id}><summary><strong>{job.order_number} · {job.event.replaceAll('_',' ')}</strong><span>{labels[job.state] ?? job.state}</span></summary><p>Checkout email: {job.recipient}<br />Created: {kitchenTime(job.created_at)}<br />Provider submission: {kitchenTime(job.submitted_at)} · Attempts: {job.attempts}</p>{job.last_error && <p className="kitchen-error">{job.last_error}</p>}<h3>{job.preview.subject}</h3><pre>{job.preview.text}</pre></details>)}</div><nav className="history-pagination" aria-label="Email pages"><button type="button" className="kitchen-secondary" disabled={page === 0} onClick={() => { setData(null); setPage(value => value - 1) }}>Previous</button><button type="button" className="kitchen-secondary" disabled={!data.hasMore} onClick={() => { setData(null); setPage(value => value + 1) }}>Next</button></nav></>}
  </section>
}
