'use client'
import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

function statusBadge(status: string) {
  const colors: Record<string, string> = {
    active: 'bg-[#d1fae5] text-[#065f46]',
    pending: 'bg-[#fff3cd] text-[#7c4f00]',
    suspended: 'bg-[#fde8e8] text-[#9b1c1c]',
    revoked: 'bg-[#f2f2f7] text-[#6e6e73]',
  }
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[status] || ''}`}>{status}</span>
}

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ display_name: '', role: '', status: '', is_admin: false })
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  async function fetchUser() {
    const res = await fetch(`/api/admin/users/${id}`)
    if (res.status === 403) { router.push('/login'); return }
    const data = await res.json()
    setUser(data)
    setForm({ display_name: data.display_name || '', role: data.role, status: data.status, is_admin: !!data.is_admin })
    setLoading(false)
  }

  useEffect(() => { fetchUser() }, [id])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(''); setMsg('')
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error); setSaving(false); return }
    setUser(data); setEditing(false); setMsg('Saved'); setSaving(false)
  }

  async function handleResetDid() {
    if (!confirm('Clear this DID? The user will need to generate a new one.')) return
    setResetting(true)
    const res = await fetch(`/api/admin/users/${id}/reset-did`, { method: 'POST' })
    if (res.ok) { setMsg('DID cleared — user can now generate a new one'); fetchUser() }
    else setError('Reset failed')
    setResetting(false)
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault()
    setSavingPassword(true); setError(''); setMsg('')
    const res = await fetch(`/api/admin/users/${id}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: newPassword }),
    })
    const data = await res.json()
    if (res.ok) { setMsg('Password updated'); setNewPassword('') }
    else setError(data.error)
    setSavingPassword(false)
  }

  async function handleHardDelete() {
    if (!confirm(`Permanently delete ${user.email || user.telegram_id}? This cannot be undone and will free up the email address.`)) return
    setDeleting(true)
    const res = await fetch(`/api/admin/users/${id}/hard-delete`, { method: 'POST' })
    if (res.ok) router.push('/admin/users')
    else { setError('Delete failed'); setDeleting(false) }
  }

  async function handleRevoke() {
    if (!confirm(`Revoke ${user.email || user.telegram_id}? This will disable their DID.`)) return
    await fetch(`/api/admin/users/${id}`, { method: 'DELETE' })
    router.push('/admin/users')
  }

  if (loading) return <div className="max-w-2xl mx-auto text-sm text-[#6e6e73] py-8">Loading…</div>
  if (!user) return <div className="max-w-2xl mx-auto text-sm text-[#ff3b30] py-8">Not found</div>

  const inputCls = 'border border-[#d1d1d6] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1d4ed8] bg-white w-full'

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/admin/users" className="text-sm text-[#6e6e73] hover:text-[#1c1c1e]">← Users</Link>
        <h1 className="text-xl font-semibold text-[#1c1c1e]">{user.display_name || 'User'}</h1>
        {statusBadge(user.status)}
      </div>

      {/* Identity info */}
      <div className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#1c1c1e]">Identity</h2>
        {[
          ['ID', user.id],
          ['Email', user.email],
          ['Telegram', user.telegram_id],
          ['Email verified', user.email_verified_at ? new Date(user.email_verified_at).toLocaleString() : 'No'],
          ['Telegram verified', user.telegram_verified_at ? new Date(user.telegram_verified_at).toLocaleString() : 'No'],
          ['Created', new Date(user.created_at).toLocaleString()],
          ['Created by', user.created_by],
        ].filter(([, v]) => v).map(([k, v]) => (
          <div key={k as string} className="flex justify-between text-sm">
            <span className="text-[#6e6e73]">{k}</span>
            <span className="text-[#1c1c1e] font-mono text-xs max-w-sm truncate text-right" title={String(v)}>{String(v)}</span>
          </div>
        ))}
      </div>

      {/* DID */}
      <div className="bg-white rounded-2xl p-5 space-y-2">
        <h2 className="text-sm font-semibold text-[#1c1c1e]">DID</h2>
        {user.did ? (
          <>
            <code className="block bg-[#f2f2f7] rounded-lg px-3 py-2 text-xs text-[#1c1c1e] break-all">{user.did}</code>
            <p className="text-xs text-[#6e6e73]">Issued {new Date(user.did_issued_at).toLocaleString()}</p>
          </>
        ) : (
          <p className="text-sm text-[#6e6e73]">No DID issued yet.</p>
        )}
      </div>

      {/* Edit */}
      <div className="bg-white rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#1c1c1e]">Settings</h2>
          {!editing && <button onClick={() => setEditing(true)} className="text-sm text-[#1d4ed8] hover:underline">Edit</button>}
        </div>
        {editing ? (
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="block text-xs text-[#1c1c1e] mb-1">Display name</label>
              <input value={form.display_name} onChange={e => setForm(v => ({ ...v, display_name: e.target.value }))} className={inputCls} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#1c1c1e] mb-1">Role</label>
                <select value={form.role} onChange={e => setForm(v => ({ ...v, role: e.target.value }))} className={inputCls}>
                  <option value="operator">operator</option>
                  <option value="admin">admin</option>
                  <option value="agent">agent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#1c1c1e] mb-1">Status</label>
                <select value={form.status} onChange={e => setForm(v => ({ ...v, status: e.target.value }))} className={inputCls}>
                  <option value="active">active</option>
                  <option value="pending">pending</option>
                  <option value="suspended">suspended</option>
                  <option value="revoked">revoked</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#1c1c1e] cursor-pointer">
              <input type="checkbox" checked={form.is_admin} onChange={e => setForm(v => ({ ...v, is_admin: e.target.checked }))} />
              Admin access
            </label>
            {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
            {msg && <p className="text-xs text-[#30d158]">{msg}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={saving}
                className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors">
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button type="button" onClick={() => setEditing(false)}
                className="px-4 py-2 border border-[#d1d1d6] text-sm text-[#1c1c1e] rounded-lg hover:bg-[#f2f2f7]">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2 text-sm">
            {[['Role', user.role], ['Admin', user.is_admin ? 'Yes' : 'No']].map(([k, v]) => (
              <div key={k as string} className="flex justify-between">
                <span className="text-[#6e6e73]">{k}</span>
                <span className="text-[#1c1c1e]">{String(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Password reset */}
      <div className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#1c1c1e]">Reset Password</h2>
        <form onSubmit={handleResetPassword} className="flex gap-2">
          <input
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            minLength={8}
            required
            className={`flex-1 ${inputCls}`}
          />
          <button type="submit" disabled={savingPassword}
            className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap">
            {savingPassword ? 'Saving…' : 'Set password'}
          </button>
        </form>
      </div>

      <div className="flex justify-between items-center">
        <button onClick={handleResetDid} disabled={resetting || !user.did}
          className="px-4 py-2 border border-[#d1d1d6] hover:bg-[#f2f2f7] disabled:opacity-40 disabled:cursor-not-allowed text-[#1c1c1e] text-sm rounded-lg transition-colors">
          {resetting ? 'Resetting…' : 'Reset DID'}
        </button>
        <div className="flex gap-2">
          {user.status === 'revoked' && (
            <button onClick={handleHardDelete} disabled={deleting}
              className="px-4 py-2 bg-[#ff3b30] hover:bg-[#cc2200] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors">
              {deleting ? 'Deleting…' : 'Permanently Delete'}
            </button>
          )}
          <button onClick={handleRevoke}
            className="px-4 py-2 border border-[#ff3b30] text-[#ff3b30] hover:bg-[#fff0ef] text-sm rounded-lg transition-colors">
            Revoke account
          </button>
        </div>
      </div>
    </div>
  )
}
