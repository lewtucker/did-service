import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f2f2f7] flex items-center justify-center">
      <div className="bg-white rounded-2xl shadow-sm p-10 w-full max-w-md text-center space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#1c1c1e]">DID Identity Service</h1>
          <p className="text-sm text-[#6e6e73] mt-2">Decentralized identity for AI agents and operators</p>
        </div>
        <div className="space-y-3">
          <Link href="/register"
            className="block w-full py-2.5 bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-medium rounded-xl transition-colors">
            Request a DID
          </Link>
          <Link href="/login"
            className="block w-full py-2.5 bg-white border border-[#d1d1d6] hover:bg-[#f2f2f7] text-[#1c1c1e] text-sm font-medium rounded-xl transition-colors">
            Sign In
          </Link>
        </div>
        <p className="text-xs text-[#6e6e73]">
          Admin?{' '}
          <Link href="/admin" className="text-[#1d4ed8] hover:underline">Admin panel →</Link>
        </p>
      </div>
    </main>
  )
}
