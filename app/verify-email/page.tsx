'use client'
import { useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Suspense } from 'react'

function VerifyContent() {
  const params = useSearchParams()
  const router = useRouter()
  const [status, setStatus] = useState<'verifying' | 'ok' | 'error'>('verifying')
  const [error, setError] = useState('')

  useEffect(() => {
    const token = params.get('token')
    if (!token) { setStatus('error'); setError('No token in URL'); return }
    fetch('/api/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    }).then(r => r.json()).then(data => {
      if (data.ok) { setStatus('ok'); setTimeout(() => router.push('/dashboard'), 1500) }
      else { setStatus('error'); setError(data.error || 'Verification failed') }
    }).catch(() => { setStatus('error'); setError('Request failed') })
  }, [])

  return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md text-center space-y-4">
        {status === 'verifying' && <><div className="text-4xl animate-pulse">🔐</div><p className="text-sm text-[#6e6e73]">Verifying…</p></>}
        {status === 'ok' && <><div className="text-4xl">✅</div><h2 className="text-xl font-semibold text-[#1c1c1e]">Email verified</h2><p className="text-sm text-[#6e6e73]">Redirecting to your dashboard…</p></>}
        {status === 'error' && <><div className="text-4xl">❌</div><h2 className="text-xl font-semibold text-[#1c1c1e]">Verification failed</h2><p className="text-sm text-[#ff3b30]">{error}</p></>}
      </div>
    </main>
  )
}

export default function VerifyPage() {
  return <Suspense><VerifyContent /></Suspense>
}
