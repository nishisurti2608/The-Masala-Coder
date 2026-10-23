import { resendTransport } from './resend-transport.mjs'

// FR-003 / NFR-003: actionable setup failures without exposing provider bodies,
// credentials, recipient addresses or arbitrary exception messages.
export function emailSetupFailure(error, stage) {
  if (stage === 'save') return 'Resend accepted the test email, but local settings could not be saved. Check your inbox and project folder permissions before running setup again.'
  if (stage === 'verify') return 'Resend responded, but its confirmation could not be verified. Check Resend → Emails before retrying; the test email may have been submitted.'
  if (stage === 'send') {
    const code = error?.cause?.code ?? error?.code
    if (['ENOTFOUND','EAI_AGAIN'].includes(code)) return 'Cannot find api.resend.com (DNS lookup failed). Check your internet connection, VPN or network DNS settings, then try again. Email settings were not saved.'
    if (['CERT_HAS_EXPIRED','DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY'].includes(code)) return 'A secure connection to Resend could not be verified. Check your computer clock and trusted network certificates; do not disable certificate checks. Email settings were not saved.'
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError' || ['ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT'].includes(code)) return 'The connection to Resend timed out. Check Resend → Emails before retrying because submission could not be confirmed. Check your internet connection, VPN or firewall access to api.resend.com. Email settings were not saved.'
    return 'Could not connect to Resend. Check your internet connection and Resend → Emails before retrying; submission could not be confirmed. Email settings were not saved.'
  }
  if (error?.message === 'Run this setup command in your own interactive terminal.') return error.message
  if (error?.message === 'Cancelled') return 'Email setup cancelled. No email settings were saved.'
  return 'Email setup could not start. Run npm run setup:email in your VS Code project terminal. No credentials were printed.'
}
export function emailRejection(status) {
  if (status === 401) return 'Resend rejected the API key (HTTP 401). Copy an active sending key from Resend → API Keys into the hidden prompt. Email settings were not saved.'
  if (status === 403) return 'Resend refused sending (HTTP 403). Check that the key allows sending and use the exact email registered to your Resend account with the free test sender. Email settings were not saved.'
  if (status === 429) return 'Resend is limiting requests (HTTP 429). Wait before retrying and check the free-plan usage in Resend. Email settings were not saved.'
  return 'Resend did not accept the setup email. Check Resend → Emails, your sending key and your registered account email. Email settings were not saved.'
}
export async function verifyEmailSetup(key, recipient, { send = resendTransport, save, id = crypto.randomUUID() } = {}) {
  let stage = 'send'
  try {
    const response = await send('https://api.resend.com/emails', {
      method:'POST', headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','User-Agent':'TMC-Sandbox/0.0.0','Idempotency-Key':`tmc-setup-${id}`},
      body:JSON.stringify({from:'TMC <onboarding@resend.dev>',to:[recipient],subject:'[TMC TEST] Email connection check',text:'Your TMC test email connection is working. No order was created and no payment was taken. Sandbox order updates will be routed only to this test address. Customer sending needs an approved verified sender before launch.'}), signal:AbortSignal.timeout(45000),
    })
    if (!response.ok) return {ok:false,message:emailRejection(response.status)}
    stage = 'verify'
    const data = await response.json()
    if (typeof data?.id !== 'string' || !/^[A-Za-z0-9_-]{1,200}$/.test(data.id)) return {ok:false,message:emailSetupFailure(null,stage)}
    stage = 'save'
    await save({EMAIL_MODE:'resend_test',RESEND_API_KEY:key,EMAIL_TEST_RECIPIENT:recipient})
    return {ok:true,message:'Test email accepted by Resend. Check your inbox/spam folder. Settings saved in ignored .dev.vars; restart npm run dev to load them.'}
  } catch(error) { return {ok:false,message:emailSetupFailure(error,stage)} }
}
