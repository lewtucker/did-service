import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { createAdminSession, SESSION_COOKIE } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { token } = await req.json()
  if (!token) return NextResponse.json({ error: 'token required' }, { status: 400 })

  const row = db().prepare('SELECT * FROM verification_tokens WHERE token = ?').get(token) as any
  if (!row) return NextResponse.json({ error: 'Invalid token' }, { status: 400 })
  if (row.used_at) return NextResponse.json({ error: 'Token already used' }, { status: 400 })
  if (new Date(row.expires_at) < new Date()) return NextResponse.json({ error: 'Token expired' }, { status: 400 })

  const now = new Date().toISOString()
  db().prepare('UPDATE verification_tokens SET used_at = ? WHERE token = ?').run(now, token)
  db().prepare('UPDATE users SET email_verified_at = ?, status = ? WHERE id = ?')
    .run(now, 'active', row.user_id)

  const sessionToken = createAdminSession(row.user_id)
  const res = NextResponse.json({ ok: true, next: '/dashboard' })
  res.cookies.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24,
  })
  return res
}
