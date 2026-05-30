import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireServiceToken, generateToken } from '@/lib/auth'

export async function POST(req: NextRequest) {
  if (!requireServiceToken(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { session_id } = await req.json()
  if (!session_id) return NextResponse.json({ error: 'session_id required' }, { status: 400 })

  const nonce = generateToken()
  const now = new Date()
  const expires = new Date(now.getTime() + 30_000).toISOString()

  db().prepare(`
    INSERT INTO nonces (nonce, session_id, issued_at, expires_at, used)
    VALUES (?, ?, ?, ?, 0)
  `).run(nonce, session_id, now.toISOString(), expires)

  return NextResponse.json({ nonce, expires_at: expires }, { status: 201 })
}
