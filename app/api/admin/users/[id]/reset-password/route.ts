import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, hashPassword } from '@/lib/auth'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params

  const { password } = await req.json()
  if (!password || password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  const user = db().prepare('SELECT id FROM users WHERE id = ?').get(id)
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  db().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), id)
  return NextResponse.json({ ok: true })
}
