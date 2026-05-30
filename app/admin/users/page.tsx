'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

function statusBadge(status: string) {
  const colors: Record<string, string> = {
    active: 'bg-[#d1fae5] text-[#065f46]',
    pending: 'bg-[#fff3cd] text-[#7c4f00]',
    suspended: 'bg-[#fde8e8] text-[#9b1c1c]',
    revoked: 'bg-[#f2f2f7] text-[#6e6e73]',
  }
  return <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${colors[status] || ''}`}>{status}</span>
}

export default function AdminUsersPage() {
  const router = useRouter()
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [showRevoked, setShowRevoked] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [invite, setInvite] = useState({ email: '', display_name: '', role: 'operator', is_admin: false })
  const [inviting, setInviting] = useState(false)
  const [inviteMsg, setInviteMsg] = useState('')
  const [error, setError] = useState('')
  const [editingName, setEditingName] = useState<{ id: string; value: string } | null>(null)

  async function fetchUsers() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '100' })
      if (q) params.set('q', q)
      if (!showRevoked) params.set('exclude_revoked', '1')
      const res = await fetch(`/api/admin/users?${params}`)
      if (res.status === 403) { router.push('/login'); return }
      const data = await res.json()
      setUsers(data.items); setTotal(data.total)
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchUsers() }, [q, showRevoked])

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault(); setInviting(true); setInviteMsg(''); setError('')
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invite),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      setInviteMsg(`Invited ${invite.email}`)
      setInvite({ email: '', display_name: '', role: 'operator', is_admin: false })
      setShowInvite(false)
      fetchUsers()
    } finally { setInviting(false) }
  }

  async function saveDisplayName(id: string, display_name: string) {
    await fetch(`/api/admin/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name }),
    })
    setEditingName(null)
    fetchUsers()
  }

  async function handleDelete(id: string, email: string) {
    if (!confirm(`Revoke identity for ${email}?`)) return
    await fetch(`/api/admin/users/${id}`, { method: 'DELETE' })
    fetchUsers()
  }

  async function toggleAdmin(id: string, current: number) {
    await fetch(`/api/admin/users/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_admin: current ? 0 : 1 }),
    })
    fetchUsers()
  }

  const inputCls = 'border border-[#d1d1d6] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1d4ed8] bg-white'

  return (
    <main className="min-h-screen bg-[#f2f2f7] p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-[#1c1c1e]">Users</h1>
            <p className="text-sm text-[#6e6e73]">{total} total</p>
          </div>
          <div className="flex gap-2 items-center">
            <label className="flex items-center gap-1.5 text-sm text-[#6e6e73] cursor-pointer">
              <input type="checkbox" checked={showRevoked} onChange={e => setShowRevoked(e.target.checked)} />
              Show revoked
            </label>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search…" className={`${inputCls} w-48`} />
            <button onClick={() => setShowInvite(v => !v)}
              className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-medium rounded-lg transition-colors">
              + Invite user
            </button>
          </div>
        </div>

        {showInvite && (
          <form onSubmit={handleInvite} className="bg-white rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#1c1c1e]">Invite new user</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#1c1c1e] mb-1">Email</label>
                <input type="email" required value={invite.email} onChange={e => setInvite(v => ({ ...v, email: e.target.value }))} className={`w-full ${inputCls}`} />
              </div>
              <div>
                <label className="block text-xs text-[#1c1c1e] mb-1">Display name</label>
                <input value={invite.display_name} onChange={e => setInvite(v => ({ ...v, display_name: e.target.value }))} className={`w-full ${inputCls}`} />
              </div>
              <div>
                <label className="block text-xs text-[#1c1c1e] mb-1">Role</label>
                <select value={invite.role} onChange={e => setInvite(v => ({ ...v, role: e.target.value }))} className={`w-full ${inputCls}`}>
                  <option value="operator">operator</option>
                  <option value="admin">admin</option>
                  <option value="agent">agent</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm text-[#1c1c1e] cursor-pointer">
                  <input type="checkbox" checked={invite.is_admin} onChange={e => setInvite(v => ({ ...v, is_admin: e.target.checked }))} />
                  Admin access
                </label>
              </div>
            </div>
            {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={inviting}
                className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-lg transition-colors">
                {inviting ? 'Sending…' : 'Send invite'}
              </button>
              <button type="button" onClick={() => setShowInvite(false)}
                className="px-4 py-2 border border-[#d1d1d6] text-sm text-[#1c1c1e] rounded-lg hover:bg-[#f2f2f7] transition-colors">
                Cancel
              </button>
            </div>
          </form>
        )}

        {inviteMsg && <p className="text-sm text-[#30d158]">{inviteMsg}</p>}

        <div className="bg-white rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[#d1d1d6]">
              <tr>
                {['Name', 'Email / Telegram', 'Role', 'Status', 'DID', 'Admin', ''].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-[#6e6e73] px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="text-center py-8 text-sm text-[#6e6e73]">Loading…</td></tr>}
              {!loading && users.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-sm text-[#6e6e73]">No users</td></tr>}
              {users.map((u, i) => (
                <tr key={u.id} onClick={() => editingName?.id !== u.id && router.push(`/admin/users/${u.id}`)}
                  className={`border-b border-[#d1d1d6]/50 cursor-pointer hover:bg-[#f2f2f7] ${i % 2 === 0 ? 'bg-[#f9f9fb]' : ''}`}>
                  <td className="px-4 py-2 font-medium text-[#1c1c1e]" onClick={e => { e.stopPropagation(); setEditingName({ id: u.id, value: u.display_name || '' }) }}>
                    {editingName?.id === u.id ? (
                      <input
                        autoFocus
                        value={editingName.value}
                        onChange={e => setEditingName(v => v && ({ ...v, value: e.target.value }))}
                        onBlur={() => saveDisplayName(u.id, editingName.value)}
                        onKeyDown={e => { if (e.key === 'Enter') saveDisplayName(u.id, editingName.value); if (e.key === 'Escape') setEditingName(null) }}
                        onClick={e => e.stopPropagation()}
                        className="border border-[#1d4ed8] rounded px-2 py-0.5 text-sm outline-none w-full"
                      />
                    ) : (
                      <span className="hover:text-[#1d4ed8]" title="Click to edit">{u.display_name || '—'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#6e6e73]">{u.email || u.telegram_id || '—'}</td>
                  <td className="px-4 py-3 text-[#1c1c1e]">{u.role}</td>
                  <td className="px-4 py-3">{statusBadge(u.status)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[#6e6e73] max-w-[180px] truncate" title={u.did}>{u.did ? u.did.slice(0, 20) + '…' : '—'}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleAdmin(u.id, u.is_admin)}
                      className={`text-xs px-2 py-0.5 rounded ${u.is_admin ? 'bg-[#1d4ed8] text-white' : 'border border-[#d1d1d6] text-[#6e6e73]'}`}>
                      {u.is_admin ? 'Yes' : 'No'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => handleDelete(u.id, u.email || u.telegram_id)}
                      className="text-xs text-[#ff3b30] hover:text-[#cc2200]">Del Acct</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <a href="/dashboard" className="block text-center text-xs text-[#6e6e73] hover:underline">← Back to dashboard</a>
      </div>
    </main>
  )
}
