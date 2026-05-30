// Email sending — uses Resend if RESEND_API_KEY is set, otherwise logs to console (dev mode)

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM || 'DID Service <noreply@did.local>'

  if (!apiKey) {
    console.log(`[email:dev] To: ${to}\nSubject: ${subject}\n${html}`)
    return
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Email send failed: ${err}`)
  }
}

export function verificationEmail(verifyUrl: string): string {
  return `
    <p>Click the link below to verify your email address and continue setting up your DID identity.</p>
    <p><a href="${verifyUrl}" style="background:#1d4ed8;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;">Verify Email</a></p>
    <p>This link expires in 1 hour.</p>
    <p style="color:#666;font-size:12px;">If you didn't request this, ignore this email.</p>
  `
}

export function didConfirmationEmail(did: string): string {
  return `
    <p>Your DID identity has been issued:</p>
    <pre style="background:#f2f2f7;padding:12px;border-radius:6px;word-break:break-all;">${did}</pre>
    <p>Keep your private key file safe — it cannot be recovered if lost.</p>
    <p>Log in to your dashboard to view your identity details.</p>
  `
}
