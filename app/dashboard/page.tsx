'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [keygen, setKeygen] = useState<{ privateKeyHex: string; did: string } | null>(null)
  const [generating, setGenerating] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/auth/me').then(r => {
      if (r.status === 401) { router.push('/login'); return null }
      return r.json()
    }).then(d => { if (d) setUser(d) }).finally(() => setLoading(false))
  }, [])

  async function generateDID() {
    setGenerating(true); setError('')
    try {
      // Generate Ed25519 key pair in the browser using Web Crypto
      const keyPair = await crypto.subtle.generateKey(
        { name: 'Ed25519' } as any, true, ['sign', 'verify']
      ) as CryptoKeyPair
      const privateKeyBuf = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey) as ArrayBuffer
      const publicKeyBuf = await crypto.subtle.exportKey('raw', keyPair.publicKey) as ArrayBuffer

      const privateKeyHex = Array.from(new Uint8Array(privateKeyBuf)).map(b => b.toString(16).padStart(2, '0')).join('')
      const publicKeyHex = Array.from(new Uint8Array(publicKeyBuf)).map(b => b.toString(16).padStart(2, '0')).join('')

      // Register the public key with the server
      const res = await fetch('/api/identities/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ public_key: publicKeyHex }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error); return }

      setKeygen({ privateKeyHex, did: data.did })
      setUser((u: any) => ({ ...u, identity: { did: data.did, issued_at: data.issued_at } }))
    } catch (e: any) {
      setError(e.message || 'Key generation failed')
    } finally {
      setGenerating(false)
    }
  }

  function downloadKey() {
    if (!keygen) return
    const content = JSON.stringify({ did: keygen.did, private_key_hex: keygen.privateKeyHex, warning: 'Keep this file secret. It cannot be recovered.' }, null, 2)
    const blob = new Blob([content], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'did-private-key.json'; a.click()
    URL.revokeObjectURL(url)
    setSubmitted(true)
  }

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/')
  }

  if (loading) return <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center"><p className="text-sm text-[#6e6e73]">Loading…</p></main>

  return (
    <main className="min-h-screen bg-[#f2f2f7] p-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-[#1c1c1e]">My Identity</h1>
          <button onClick={signOut} className="text-sm text-[#6e6e73] hover:text-[#1c1c1e]">Sign out</button>
        </div>

        <div className="bg-white rounded-2xl p-6 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-[#6e6e73]">Name</span>
            <span className="text-[#1c1c1e] font-medium">{user?.display_name}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#6e6e73]">Email</span>
            <span className="text-[#1c1c1e]">{user?.email}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#6e6e73]">Role</span>
            <span className="text-[#1c1c1e]">{user?.role}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#6e6e73]">Email verified</span>
            <span className={user?.email_verified_at ? 'text-[#30d158]' : 'text-[#ff3b30]'}>
              {user?.email_verified_at ? '✓ Verified' : 'Not verified'}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#1c1c1e]">DID Identity</h2>
          {keygen ? (
            <div className="space-y-3">
              <div className="bg-[#fff3cd] rounded-lg p-3 text-xs text-[#7c4f00]">
                ⚠️ Download your private key now. It will not be shown again.
              </div>
              <code className="block bg-[#f2f2f7] rounded-lg px-3 py-2 text-xs text-[#1c1c1e] break-all">{keygen.did}</code>
              <button onClick={downloadKey}
                className="w-full py-2.5 bg-[#30d158] hover:bg-[#28b84a] text-white text-sm font-medium rounded-xl transition-colors">
                {submitted ? '✓ Downloaded' : 'Download private key'}
              </button>
            </div>
          ) : user?.identity ? (
            <div className="space-y-2">
              <p className="text-xs text-[#6e6e73]">Your decentralized identifier:</p>
              <code className="block bg-[#f2f2f7] rounded-lg px-3 py-2 text-xs text-[#1c1c1e] break-all">{user.identity.did}</code>
              <p className="text-xs text-[#6e6e73]">Issued {new Date(user.identity.issued_at).toLocaleDateString()}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-[#6e6e73]">You don't have a DID yet. Generate one now — your private key is created in your browser and never sent to the server.</p>
              {error && <p className="text-xs text-[#ff3b30]">{error}</p>}
              <button onClick={generateDID} disabled={generating}
                className="w-full py-2.5 bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-40 text-white text-sm font-medium rounded-xl transition-colors">
                {generating ? 'Generating…' : 'Generate DID'}
              </button>
            </div>
          )}
        </div>

        {user?.is_admin && (
          <a href="/admin" className="block text-center text-sm text-[#1d4ed8] hover:underline">Admin panel →</a>
        )}
      </div>
    </main>
  )
}
