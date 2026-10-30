// Saved options come from the server-validated paid item snapshot, never a redirect.
export function KitchenLineOptions({ json }: { json: string }) {
  let options: string[] = []
  try { const value: unknown = JSON.parse(json); if (Array.isArray(value)) options = value.filter((option): option is string => typeof option === 'string') } catch { return <small>Preparation details unavailable</small> }
  return <div className="kitchen-line-options">{options.map((option, index) => option === 'Swaminarayan'
    ? <strong key={index} className="swaminarayan-badge">Swaminarayan</strong>
    : <p key={index} className={option.startsWith('Special instructions: ') ? 'kitchen-special-instructions' : ''}>{option}</p>)}</div>
}
