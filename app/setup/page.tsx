'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function SetupPage() {
  const router = useRouter()
  const [done, setDone] = useState(false)
  const [checking, setChecking] = useState(true)
  const [form, setForm] = useState({ email: '', password: '', display_name: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/setup').then(r => r.json()).then(d => {
      if (d.setup_complete) setDone(true)
      setChecking(false)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      router.push('/login')
    } catch {
      setError('Setup failed')
    } finally {
      setLoading(false)
    }
  }

  if (checking) return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <p className="text-sm text-[#6e6e73]">Checking…</p>
    </main>
  )

  if (done) return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#1c1c1e]">Already set up</h1>
        <p className="text-sm text-[#6e6e73]">An admin account already exists.</p>
        <a href="/login" className="block text-sm text-[#1d4ed8] hover:underline">Sign in →</a>
      </div>
    </main>
  )

  return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-[#1c1c1e]">First-time setup</h1>
          <p className="text-sm text-[#6e6e73] mt-1">Create the first admin account.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { label: 'Display name', key: 'display_name', type: 'text', placeholder: 'Your name' },
            { label: 'Email', key: 'email', type: 'email', placeholder: 'admin@example.com' },
            { label: 'Password', key: 'password', type: 'password', placeholder: '' },
          ].map(f => (
            <div key={f.key}>
              <label className="block text-xs font-medium text-[#1c1c1e] mb-1">{f.label}</label>
              <input
                type={f.type} required placeholder={f.placeholder}
                value={(form as any)[f.key]}
                onChange={e => setForm(v => ({ ...v, [f.key]: e.target.value }))}
                className="w-full border border-[#d1d1d6] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1d4ed8]"
              />
            </div>
          ))}
          {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-2.5 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors">
            {loading ? 'Creating…' : 'Create admin account'}
          </button>
        </form>
      </div>
    </main>
  )
}
