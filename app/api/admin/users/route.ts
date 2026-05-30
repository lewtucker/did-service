import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, generateToken, hashPassword } from '@/lib/auth'
import { sendEmail, verificationEmail } from '@/lib/email'
import { randomUUID } from 'crypto'

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')
  const q = searchParams.get('q')
  const limit = parseInt(searchParams.get('limit') || '50')
  const offset = parseInt(searchParams.get('offset') || '0')
  const excludeRevoked = searchParams.get('exclude_revoked') === '1'

  let sql = `
    SELECT u.id, u.email, u.telegram_id, u.display_name, u.role, u.status,
           u.is_admin, u.created_at, u.email_verified_at, u.telegram_verified_at,
           i.did
    FROM users u LEFT JOIN identities i ON i.user_id = u.id
    WHERE 1=1
  `
  const params: any[] = []
  if (status) { sql += ' AND u.status = ?'; params.push(status) }
  if (excludeRevoked) { sql += " AND u.status != 'revoked'" }
  if (q) { sql += ' AND (u.email LIKE ? OR u.display_name LIKE ?)'; params.push(`%${q}%`, `%${q}%`) }
  sql += ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?'
  params.push(limit, offset)

  const items = db().prepare(sql).all(...params)
  return NextResponse.json({ total: items.length, items })
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const { email, telegram_id, display_name, role, is_admin: makeAdmin } = body

  if (!email && !telegram_id) {
    return NextResponse.json({ error: 'email or telegram_id required' }, { status: 400 })
  }

  // Check for existing user with same email/telegram_id
  if (email) {
    const existing = db().prepare('SELECT id, status FROM users WHERE email = ?').get(email) as any
    if (existing) {
      const msg = existing.status === 'revoked'
        ? 'This email belongs to a revoked account. Delete it first or use a different email.'
        : 'This email is already registered.'
      return NextResponse.json({ error: msg }, { status: 409 })
    }
  }
  if (telegram_id) {
    const existing = db().prepare('SELECT id FROM users WHERE telegram_id = ?').get(telegram_id)
    if (existing) return NextResponse.json({ error: 'This Telegram ID is already registered.' }, { status: 409 })
  }

  const id = randomUUID()
  const now = new Date().toISOString()

  db().prepare(`
    INSERT INTO users (id, email, telegram_id, display_name, role, status, is_admin, created_at, created_by)
    VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?)
  `).run(id, email || null, telegram_id || null, display_name || email || telegram_id || '', role || 'operator', makeAdmin ? 1 : 0, now, admin.id)

  // Send invite email if email provided
  if (email) {
    const token = generateToken()
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    db().prepare(`INSERT INTO verification_tokens (token, user_id, channel, purpose, expires_at) VALUES (?, ?, 'email', 'invite', ?)`)
      .run(token, id, expires)
    const base = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
    try {
      await sendEmail(email, 'You have been invited to DID Identity Service',
        verificationEmail(`${base}/verify-email?token=${token}`))
    } catch (e: any) {
      // User was created but email failed — clean up and return the error
      db().prepare('DELETE FROM verification_tokens WHERE user_id = ?').run(id)
      db().prepare('DELETE FROM users WHERE id = ?').run(id)
      return NextResponse.json({ error: `Email failed: ${e.message}` }, { status: 502 })
    }
  }

  const user = db().prepare('SELECT * FROM users WHERE id = ?').get(id)
  return NextResponse.json(user, { status: 201 })
}
