// FR-045: repeat an original two-tone kitchen alert until staff accept all waiting orders.
export const unacceptedOrderCount = (orders: readonly { kitchen_status: string }[]) => orders.filter(order => order.kitchen_status === 'new').length

type Schedule = (callback: () => void, milliseconds: number) => () => void
const schedule: Schedule = (callback, milliseconds) => {
  const timer = setInterval(callback, milliseconds)
  return () => clearInterval(timer)
}

export class KitchenAlarm {
  private context: AudioContext | null = null
  private cancelRepeat: (() => void) | null = null
  private tones = new Map<OscillatorNode, GainNode>()

  private createContext: () => AudioContext
  private repeat: Schedule
  constructor(createContext: () => AudioContext = () => new AudioContext(), repeat: Schedule = schedule) {
    this.createContext = createContext
    this.repeat = repeat
  }

  async enable() {
    if (!this.context || this.context.state === 'closed') this.context = this.createContext()
    await this.context.resume()
    if (this.context.state !== 'running') throw new Error('Sound is blocked. Click Enable alarm again and check your laptop audio.')
  }

  preview() {
    const context = this.context
    if (!context || context.state !== 'running') return
    // A bright, rapid high/low pattern fills each two-second cycle.
    for (let i = 0; i < 8; i++) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const start = context.currentTime + .03 + i * .25
      oscillator.type = 'square'
      oscillator.frequency.value = i % 2 === 0 ? 800 : 1200
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(.22, start + .01)
      gain.gain.exponentialRampToValueAtTime(.001, start + .22)
      oscillator.connect(gain); gain.connect(context.destination)
      this.tones.set(oscillator, gain)
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.tones.delete(oscillator) }
      oscillator.start(start); oscillator.stop(start + .23)
    }
  }

  start() {
    if (!this.context || this.cancelRepeat) return
    this.preview()
    this.cancelRepeat = this.repeat(() => this.preview(), 2000)
  }

  stop() {
    this.cancelRepeat?.()
    this.cancelRepeat = null
    for (const [oscillator, gain] of this.tones) {
      oscillator.onended = null
      try { oscillator.stop() } catch { /* Already ended. */ }
      oscillator.disconnect(); gain.disconnect()
    }
    this.tones.clear()
  }

  dispose() {
    this.stop()
    const context = this.context
    this.context = null
    if (context && context.state !== 'closed') void context.close().catch(() => {})
  }
}
