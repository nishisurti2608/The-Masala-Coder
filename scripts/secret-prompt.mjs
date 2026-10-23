import { emitKeypressEvents } from 'node:readline'

export async function secret(prompt, visible = false) {
  if (!process.stdin.isTTY) throw new Error('Run this setup command in your own interactive terminal.')
  emitKeypressEvents(process.stdin)
  return new Promise((resolve, reject) => {
    let value = ''
    const done = () => {
      process.stdin.off('keypress', handler)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
    }
    const handler = (text, key) => {
      if (key?.ctrl && key.name === 'c') { done(); reject(new Error('Cancelled')); return }
      if (key?.name === 'return' || key?.name === 'enter') { done(); resolve(value); return }
      if (key?.name === 'backspace') {
        if (value.length && visible) process.stdout.write('\b \b')
        value = value.slice(0, -1)
      } else if (text && !key?.ctrl && !key?.meta && !/[\r\n\x00-\x1f\x7f]/.test(text)) {
        value += text
        if (visible) process.stdout.write(text)
      }
    }
    // Enable hidden input before displaying the prompt, including fast paste.
    process.stdin.setRawMode(true)
    process.stdin.on('keypress', handler)
    process.stdin.resume()
    process.stdout.write(prompt)
  })
}
