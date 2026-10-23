// FR-001/002: guest details only; payment/order acceptance still belongs to the server.
export type ContactDetails = { name: string; mobile: string; email: string }
export type ContactErrors = Partial<Record<keyof ContactDetails, string>>

export function validateContact(details: ContactDetails): ContactErrors {
  const errors: ContactErrors = {}
  const name = details.name.trim()
  if (!name || name.length > 100) errors.name = 'Enter your name (up to 100 characters).'
  const mobile = details.mobile.trim()
  const digits = mobile.replace(/\D/g, '')
  if (!/^[+\d\s().-]+$/.test(mobile) || digits.length < 7 || digits.length > 15 || mobile.length > 40) {
    errors.mobile = 'Enter a valid mobile number, including the area code.'
  }
  const email = details.email.trim()
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.'
  return errors
}
