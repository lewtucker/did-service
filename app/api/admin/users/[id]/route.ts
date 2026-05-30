import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const user = db().prepare(`
    SELECT u.*, i.did, i.issued_at as did_issued_at
    FROM users u LEFT JOIN identities i ON i.user_id = u.id
    WHERE u.id = ?
  `).get(id)
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(user)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const { display_name, role, status, is_admin, metadata } = await req.json()

  const user = db().prepare('SELECT * FROM users WHERE id = ?').get(id) as any
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  db().prepare(`
    UPDATE users SET
      display_name = COALESCE(?, display_name),
      role = COALESCE(?, role),
      status = COALESCE(?, status),
      is_admin = COALESCE(?, is_admin),
      metadata = COALESCE(?, metadata)
    WHERE id = ?
  `).run(display_name ?? null, role ?? null, status ?? null,
         is_admin !== undefined ? (is_admin ? 1 : 0) : null,
         metadata ? JSON.stringify(metadata) : null, id)

  return NextResponse.json(db().prepare('SELECT * FROM users WHERE id = ?').get(id))
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (id === admin.id) return NextResponse.json({ error: 'Cannot delete yourself' }, { status: 400 })
  db().prepare("UPDATE users SET status = 'revoked' WHERE id = ?").run(id)
  db().prepare("UPDATE identities SET metadata = json_set(metadata, '$.revoked', 1) WHERE user_id = ?").run(id)
  return new NextResponse(null, { status: 204 })
}
