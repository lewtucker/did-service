import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import { randomUUID } from 'crypto'

// Creates the first admin account. Disabled once any user exists.
export async function POST(req: NextRequest) {
  const existing = db().prepare('SELECT COUNT(*) as n FROM users').get() as any
  if (existing.n > 0) {
    return NextResponse.json({ error: 'Setup already complete' }, { status: 409 })
  }

  const { email, password, display_name } = await req.json()
  if (!email || !password) {
    return NextResponse.json({ error: 'email and password required' }, { status: 400 })
  }

  const id = randomUUID()
  const now = new Date().toISOString()
  db().prepare(`
    INSERT INTO users (id, email, display_name, role, status, password_hash, is_admin,
                       email_verified_at, created_at, created_by)
    VALUES (?, ?, ?, 'admin', 'active', ?, 1, ?, ?, 'setup')
  `).run(id, email, display_name || email, hashPassword(password), now, now)

  return NextResponse.json({ ok: true, id, email }, { status: 201 })
}

export async function GET() {
  const existing = db().prepare('SELECT COUNT(*) as n FROM users').get() as any
  return NextResponse.json({ setup_complete: existing.n > 0 })
}
