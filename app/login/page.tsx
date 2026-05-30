'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      router.push(data.is_admin ? '/admin/users' : '/dashboard')
    } catch {
      setError('Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md space-y-6">
        <h1 className="text-xl font-semibold text-[#1c1c1e]">Sign In</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#1c1c1e] mb-1">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
              className="w-full border border-[#d1d1d6] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1d4ed8]" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1c1c1e] mb-1">Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required
              className="w-full border border-[#d1d1d6] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1d4ed8]" />
          </div>
          {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-2.5 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors">
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
        <Link href="/" className="block text-center text-xs text-[#6e6e73] hover:underline">← Back</Link>
      </div>
    </main>
  )
}
