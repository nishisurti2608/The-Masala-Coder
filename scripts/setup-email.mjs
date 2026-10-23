import { secret } from './secret-prompt.mjs'
import { updateLocalSettings } from './local-settings.mjs'
import { emailSetupFailure, verifyEmailSetup } from './email-setup.mjs'

try {
  console.log('Resend FREE sandbox setup. This sends one setup-test email to your Resend account email. Future sandbox order updates go only to that address.')
  const key = (await secret('Resend API key (hidden): ')).trim()
  if (!/^re_[A-Za-z0-9_-]{12,}$/.test(key)) { console.error('Enter a valid Resend API key through the hidden prompt.');process.exitCode=1 }
  else {
    const recipient = (await secret('Your Resend account email: ',true)).trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient.length>254) { console.error('Enter the email address you used to sign up for Resend.');process.exitCode=1 }
    else {
      console.log('Connecting securely to Resend. This can take up to 45 seconds; no automatic resend will occur.')
      const result=await verifyEmailSetup(key,recipient,{save:updateLocalSettings})
      if (result.ok) {
        console.log(result.message)
        console.log('Only the configured test recipient receives sandbox updates. No domain or paid plan was purchased.')
      } else { console.error(result.message);process.exitCode=1 }
    }
  }
} catch(error) { console.error(emailSetupFailure(error,'prompt'));process.exitCode=1 }
