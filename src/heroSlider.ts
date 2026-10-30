// FR-010: rotate presentation only; no cart, order or payment changes on a timer.
export function startHeroRotation(advance: () => void, canRotate: () => boolean): () => void {
  const timer = setInterval(() => { if (canRotate()) advance() }, 5000)
  return () => clearInterval(timer)
}
