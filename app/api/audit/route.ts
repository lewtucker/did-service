import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireServiceToken, requireAuth } from '@/lib/auth'
import { randomUUID } from 'crypto'

export async function POST(req: NextRequest) {
  if (!requireServiceToken(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const body = await req.json()
  const id = randomUUID()
  const ts = new Date().toISOString()
  db().prepare(`
    INSERT INTO audit_records
      (id, ts, did, session_id, tool_name, tool_args, classification, anomaly_reason, result_status, latency_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, ts, body.did, body.session_id, body.tool_name,
         JSON.stringify(body.tool_args || {}), body.classification,
         body.anomaly_reason || null, body.result_status, body.latency_ms)
  return NextResponse.json({ id }, { status: 201 })
}

export async function GET(req: NextRequest) {
  const user = await requireAuth(req)
  if (!user || !user.is_admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const did = searchParams.get('did')
  const tool = searchParams.get('tool_name')
  const classification = searchParams.get('classification')
  const since = searchParams.get('since')
  const until = searchParams.get('until')
  const limit = parseInt(searchParams.get('limit') || '100')
  const offset = parseInt(searchParams.get('offset') || '0')

  let sql = 'SELECT * FROM audit_records WHERE 1=1'
  const params: any[] = []
  if (did) { sql += ' AND did = ?'; params.push(did) }
  if (tool) { sql += ' AND tool_name = ?'; params.push(tool) }
  if (classification) { sql += ' AND classification = ?'; params.push(classification) }
  if (since) { sql += ' AND ts >= ?'; params.push(since) }
  if (until) { sql += ' AND ts <= ?'; params.push(until) }
  sql += ' ORDER BY ts DESC LIMIT ? OFFSET ?'
  params.push(limit, offset)

  const items = db().prepare(sql).all(...params)
  return NextResponse.json({ total: items.length, items })
}
