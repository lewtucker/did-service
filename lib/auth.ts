import { db } from './db'
import { randomBytes, createHash } from 'crypto'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

const SESSION_COOKIE = 'did_session'
const SESSION_TTL_HOURS = 24
const SERVICE_TOKEN_HEADER = 'x-service-token'

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = createHash('sha256').update(salt + password).digest('hex')
  return `${salt}:${hash}`
}

export function checkPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  return createHash('sha256').update(salt + password).digest('hex') === hash
}

export function generateToken(): string {
  return randomBytes(32).toString('hex')
}

export function createAdminSession(userId: string): string {
  const token = generateToken()
  const now = new Date()
  const expires = new Date(now.getTime() + SESSION_TTL_HOURS * 60 * 60 * 1000)
  db().prepare(`
    INSERT INTO admin_sessions (token, user_id, created_at, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(token, userId, now.toISOString(), expires.toISOString())
  return token
}

export function getSessionUser(token: string): { id: string; is_admin: number; email: string | null; display_name: string } | null {
  const row = db().prepare(`
    SELECT u.id, u.email, u.display_name, u.is_admin
    FROM admin_sessions s JOIN users u ON s.user_id = u.id
    WHERE s.token = ? AND s.expires_at > ?
  `).get(token, new Date().toISOString()) as any
  return row || null
}

export function deleteSession(token: string) {
  db().prepare('DELETE FROM admin_sessions WHERE token = ?').run(token)
}

export async function requireAuth(req: NextRequest): Promise<
  { id: string; is_admin: number; email: string | null; display_name: string } | null
> {
  const token = req.cookies.get(SESSION_COOKIE)?.value
  if (!token) return null
  return getSessionUser(token)
}

export async function requireAdmin(req: NextRequest) {
  const user = await requireAuth(req)
  if (!user || !user.is_admin) return null
  return user
}

export function requireServiceToken(req: NextRequest): boolean {
  const token = req.headers.get(SERVICE_TOKEN_HEADER)
  const expected = process.env.SERVICE_TOKEN
  if (!expected) return false
  return token === expected
}

export { SESSION_COOKIE }
