'use client'
import { useState } from 'react'
import Link from 'next/link'

type Channel = 'email' | 'telegram'

export default function RegisterPage() {
  const [channel, setChannel] = useState<Channel>('email')
  const [email, setEmail] = useState('')
  const [telegramId, setTelegramId] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [code, setCode] = useState('')
  const [userId, setUserId] = useState('')
  const [step, setStep] = useState<'form' | 'code' | 'done'>('form')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      if (channel === 'email') {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, display_name: displayName }),
        })
        const data = await res.json()
        if (!res.ok) { setError(data.error); return }
        setStep('done')
      } else {
        const res = await fetch('/api/verify-telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', telegram_id: telegramId }),
        })
        const data = await res.json()
        if (!res.ok) { setError(data.error); return }
        setUserId(data.user_id)
        setStep('code')
      }
    } catch { setError('Request failed') } finally { setLoading(false) }
  }

  async function handleCode(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/verify-telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', telegram_id: telegramId, code }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }
      window.location.href = '/dashboard'
    } catch { setError('Request failed') } finally { setLoading(false) }
  }

  const inputCls = 'w-full border border-[#d1d1d6] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1d4ed8]'

  if (step === 'done') return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md text-center space-y-4">
        <div className="text-4xl">✉️</div>
        <h2 className="text-xl font-semibold text-[#1c1c1e]">Check your email</h2>
        <p className="text-sm text-[#6e6e73]">We sent a verification link to <strong>{email}</strong>.</p>
        <Link href="/" className="text-sm text-[#1d4ed8] hover:underline">← Back to home</Link>
      </div>
    </main>
  )

  return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-[#1c1c1e]">Request a DID</h1>
          <p className="text-sm text-[#6e6e73] mt-1">Verify your identity to get started.</p>
        </div>

        {/* Channel toggle */}
        <div className="flex bg-[#f2f2f7] rounded-xl p-1 gap-1">
          {(['email', 'telegram'] as Channel[]).map(c => (
            <button key={c} onClick={() => { setChannel(c); setError('') }}
              className={`flex-1 py-1.5 text-sm rounded-lg transition-colors font-medium ${channel === c ? 'bg-white text-[#1c1c1e] shadow-sm' : 'text-[#6e6e73]'}`}>
              {c === 'email' ? '✉️ Email' : '💬 Telegram'}
            </button>
          ))}
        </div>

        {step === 'form' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1c1c1e] mb-1">Display name</label>
              <input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your name" className={inputCls} />
            </div>
            {channel === 'email' ? (
              <div>
                <label className="block text-xs font-medium text-[#1c1c1e] mb-1">Email address</label>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#1c1c1e] mb-1">Telegram user ID</label>
                <input required value={telegramId} onChange={e => setTelegramId(e.target.value)}
                  placeholder="Your numeric Telegram user ID" className={inputCls} />
                <p className="text-xs text-[#6e6e73] mt-1">Send /start to the bot to get your ID.</p>
              </div>
            )}
            {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors">
              {loading ? 'Sending…' : channel === 'email' ? 'Send verification email' : 'Send Telegram code'}
            </button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleCode} className="space-y-4">
            <p className="text-sm text-[#6e6e73]">Enter the 6-digit code sent to your Telegram account.</p>
            <div>
              <label className="block text-xs font-medium text-[#1c1c1e] mb-1">Verification code</label>
              <input required value={code} onChange={e => setCode(e.target.value)} placeholder="123456"
                maxLength={6} className={`${inputCls} text-center text-2xl tracking-widest font-mono`} />
            </div>
            {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors">
              {loading ? 'Verifying…' : 'Verify'}
            </button>
            <button type="button" onClick={() => setStep('form')} className="block w-full text-center text-xs text-[#6e6e73] hover:underline">← Back</button>
          </form>
        )}

        <Link href="/" className="block text-center text-xs text-[#6e6e73] hover:underline">← Back to home</Link>
      </div>
    </main>
  )
}
