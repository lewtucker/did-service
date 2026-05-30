import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { publicKeyToDid } from '@/lib/crypto'

export async function POST(req: NextRequest) {
  const user = await requireAuth(req)
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const fullUser = db().prepare('SELECT * FROM users WHERE id = ?').get(user.id) as any
  if (!fullUser.email_verified_at && !fullUser.telegram_verified_at) {
    return NextResponse.json({ error: 'Identity must be verified before requesting a DID' }, { status: 403 })
  }

  const existing = db().prepare('SELECT did FROM identities WHERE user_id = ?').get(user.id)
  if (existing) return NextResponse.json({ error: 'DID already issued' }, { status: 409 })

  const { public_key } = await req.json()
  if (!public_key) return NextResponse.json({ error: 'public_key required' }, { status: 400 })

  let publicKeyBytes: Uint8Array
  try {
    publicKeyBytes = Buffer.from(public_key, 'hex')
    if (publicKeyBytes.length !== 32) throw new Error('invalid length')
  } catch {
    return NextResponse.json({ error: 'public_key must be 32-byte hex-encoded Ed25519 public key' }, { status: 400 })
  }

  const did = publicKeyToDid(publicKeyBytes)
  const now = new Date().toISOString()

  db().prepare(`
    INSERT INTO identities (did, user_id, public_key, issued_at)
    VALUES (?, ?, ?, ?)
  `).run(did, user.id, public_key, now)

  db().prepare("UPDATE users SET status = 'active' WHERE id = ?").run(user.id)

  return NextResponse.json({ did, issued_at: now }, { status: 201 })
}
