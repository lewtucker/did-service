import Link from 'next/link'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f2f2f7]">
      <nav className="bg-white border-b border-[#d1d1d6] px-6 py-3 flex items-center gap-6">
        <span className="text-sm font-semibold text-[#1c1c1e]">DID Admin</span>
        <Link href="/admin/users" className="text-sm text-[#1d4ed8] hover:underline">Users</Link>
        <Link href="/admin/audit" className="text-sm text-[#1d4ed8] hover:underline">Audit Log</Link>
        <Link href="/dashboard" className="text-sm text-[#6e6e73] hover:text-[#1c1c1e] ml-auto">My Identity →</Link>
      </nav>
      <div className="p-6">{children}</div>
    </div>
  )
}
