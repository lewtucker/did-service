import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireServiceToken } from '@/lib/auth'
import { verifySignature } from '@/lib/crypto'

export async function POST(req: NextRequest) {
  if (!requireServiceToken(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { did, nonce, signature } = await req.json()
  if (!did || !nonce || !signature) {
    return NextResponse.json({ verified: false, reason: 'missing_fields' }, { status: 400 })
  }

  const nonceRow = db().prepare('SELECT * FROM nonces WHERE nonce = ?').get(nonce) as any
  if (!nonceRow) return NextResponse.json({ verified: false, reason: 'unknown_nonce' }, { status: 401 })
  if (nonceRow.used) return NextResponse.json({ verified: false, reason: 'nonce_used' }, { status: 401 })
  if (new Date(nonceRow.expires_at) < new Date()) {
    return NextResponse.json({ verified: false, reason: 'nonce_expired' }, { status: 401 })
  }

  const identity = db().prepare(`
    SELECT i.*, u.role, u.status, u.display_name, u.email
    FROM identities i JOIN users u ON i.user_id = u.id
    WHERE i.did = ?
  `).get(did) as any

  if (!identity) return NextResponse.json({ verified: false, reason: 'unknown_did' }, { status: 401 })
  if (identity.status === 'revoked' || identity.status === 'suspended') {
    return NextResponse.json({ verified: false, reason: 'identity_inactive' }, { status: 401 })
  }

  const message = JSON.stringify({ nonce, did })
  const valid = await verifySignature(did, message, signature)
  if (!valid) return NextResponse.json({ verified: false, reason: 'bad_signature' }, { status: 401 })

  db().prepare('UPDATE nonces SET used = 1 WHERE nonce = ?').run(nonce)

  return NextResponse.json({
    verified: true,
    identity: {
      did: identity.did,
      name: identity.display_name,
      role: identity.role,
      email: identity.email,
    },
  })
}
