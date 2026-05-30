import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkPassword, createAdminSession, SESSION_COOKIE } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { email, password } = await req.json()
  if (!email || !password) {
    return NextResponse.json({ error: 'email and password required' }, { status: 400 })
  }

  const user = db().prepare('SELECT * FROM users WHERE email = ?').get(email) as any
  if (!user || !user.password_hash || !checkPassword(password, user.password_hash)) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }
  if (user.status !== 'active') {
    return NextResponse.json({ error: 'Account not active' }, { status: 403 })
  }

  const token = createAdminSession(user.id)
  const res = NextResponse.json({ id: user.id, email: user.email, display_name: user.display_name, is_admin: user.is_admin })
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  })
  return res
}
