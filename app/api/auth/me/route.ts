import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET(req: NextRequest) {
  const user = await requireAuth(req)
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const identity = db().prepare('SELECT did, issued_at FROM identities WHERE user_id = ?').get(user.id) as any
  return NextResponse.json({ ...user, identity: identity || null })
}
