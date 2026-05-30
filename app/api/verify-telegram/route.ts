import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateToken } from '@/lib/auth'
import { sendTelegramMessage, generateVerificationCode } from '@/lib/telegram'
import { randomUUID } from 'crypto'

// POST /api/verify-telegram { action: 'send', telegram_id, user_id? }
//   → sends a 6-digit code via Telegram DM
// POST /api/verify-telegram { action: 'confirm', telegram_id, code }
//   → verifies the code, marks telegram verified

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { action } = body

  if (action === 'send') {
    const { telegram_id, user_id } = body
    if (!telegram_id) return NextResponse.json({ error: 'telegram_id required' }, { status: 400 })

    // Find or create user
    let uid = user_id
    if (!uid) {
      const existing = db().prepare('SELECT id FROM users WHERE telegram_id = ?').get(telegram_id) as any
      if (existing) {
        uid = existing.id
      } else {
        uid = randomUUID()
        const now = new Date().toISOString()
        db().prepare(`
          INSERT INTO users (id, telegram_id, display_name, role, status, created_at, created_by)
          VALUES (?, ?, ?, 'operator', 'pending', ?, 'self')
        `).run(uid, telegram_id, telegram_id, now)
      }
    }

    const code = generateVerificationCode()
    const token = generateToken()
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString() // 10 min

    // Store as verification token with the code embedded in token field
    db().prepare(`
      INSERT INTO verification_tokens (token, user_id, channel, purpose, expires_at)
      VALUES (?, ?, 'telegram', 'verify', ?)
    `).run(`tg:${code}:${token}`, uid, expires)

    try {
      await sendTelegramMessage(telegram_id, `Your DID Identity Service verification code: ${code}\n\nExpires in 10 minutes.`)
    } catch (e: any) {
      return NextResponse.json({ error: `Could not send Telegram message: ${e.message}` }, { status: 502 })
    }

    return NextResponse.json({ ok: true, user_id: uid })
  }

  if (action === 'confirm') {
    const { telegram_id, code } = body
    if (!telegram_id || !code) return NextResponse.json({ error: 'telegram_id and code required' }, { status: 400 })

    const user = db().prepare('SELECT id FROM users WHERE telegram_id = ?').get(telegram_id) as any
    if (!user) return NextResponse.json({ error: 'Unknown Telegram ID' }, { status: 400 })

    // Find a matching unused token
    const tokens = db().prepare(`
      SELECT * FROM verification_tokens
      WHERE user_id = ? AND channel = 'telegram' AND used_at IS NULL AND expires_at > ?
      ORDER BY expires_at DESC
    `).all(user.id, new Date().toISOString()) as any[]

    const match = tokens.find(t => t.token.startsWith(`tg:${code}:`))
    if (!match) return NextResponse.json({ error: 'Invalid or expired code' }, { status: 400 })

    const now = new Date().toISOString()
    db().prepare('UPDATE verification_tokens SET used_at = ? WHERE token = ?').run(now, match.token)
    db().prepare("UPDATE users SET telegram_verified_at = ?, status = 'active' WHERE id = ?").run(now, user.id)

    const { createAdminSession, SESSION_COOKIE } = await import('@/lib/auth')
    const sessionToken = createAdminSession(user.id)
    const res = NextResponse.json({ ok: true, next: '/dashboard' })
    res.cookies.set(SESSION_COOKIE, sessionToken, {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24,
    })
    return res
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
