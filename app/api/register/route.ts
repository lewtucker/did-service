import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateToken } from '@/lib/auth'
import { sendEmail, verificationEmail } from '@/lib/email'
import { randomUUID } from 'crypto'

export async function POST(req: NextRequest) {
  const { email, telegram_id, display_name } = await req.json()
  if (!email && !telegram_id) {
    return NextResponse.json({ error: 'email or telegram_id required' }, { status: 400 })
  }

  // Check for existing user
  if (email) {
    const existing = db().prepare('SELECT id FROM users WHERE email = ?').get(email)
    if (existing) return NextResponse.json({ error: 'Email already registered' }, { status: 409 })
  }

  const id = randomUUID()
  const now = new Date().toISOString()
  db().prepare(`
    INSERT INTO users (id, email, telegram_id, display_name, role, status, created_at, created_by)
    VALUES (?, ?, ?, ?, 'operator', 'pending', ?, 'self')
  `).run(id, email || null, telegram_id || null, display_name || email || telegram_id || '', now)

  if (email) {
    const token = generateToken()
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    db().prepare(`INSERT INTO verification_tokens (token, user_id, channel, purpose, expires_at) VALUES (?, ?, 'email', 'verify', ?)`)
      .run(token, id, expires)
    const base = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
    await sendEmail(email, 'Verify your email — DID Identity Service',
      verificationEmail(`${base}/verify-email?token=${token}`))
  }

  return NextResponse.json({ ok: true, message: email ? 'Check your email to continue' : 'Registration received' })
}
