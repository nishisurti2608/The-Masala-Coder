import { request } from 'node:https'

// Local setup only. Native HTTPS lets slow DNS/TLS use the full setup deadline,
// without fetch's separate connection timeout. No redirects or automatic resend.
export function resendTransport(url, options = {}, makeRequest = request) {
  if (url !== 'https://api.resend.com/emails') return Promise.reject(new Error('Unexpected email endpoint'))
  return new Promise((resolve, reject) => {
    const outgoing = makeRequest(url, {
      method: options.method ?? 'POST', headers: options.headers,
      signal: options.signal, rejectUnauthorized: true,
    }, incoming => {
      const chunks = []
      let length = 0
      incoming.on('data', chunk => {
        length += chunk.length
        if (length > 65536) { outgoing.destroy(new Error('Email response exceeded limit')); return }
        chunks.push(chunk)
      })
      incoming.on('error', reject)
      incoming.on('aborted', () => reject(new Error('Email response interrupted')))
      incoming.on('end', () => {
        const status = incoming.statusCode ?? 502
        resolve(new Response(Buffer.concat(chunks), { status }))
      })
    })
    outgoing.on('error', reject)
    outgoing.end(options.body)
  })
}
