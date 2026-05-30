import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params

  const user = db().prepare('SELECT id FROM users WHERE id = ?').get(id)
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  db().prepare('DELETE FROM identities WHERE user_id = ?').run(id)

  return NextResponse.json({ ok: true })
}
