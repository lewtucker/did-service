'use client'
import { useState, useEffect } from 'react'

function classColor(c: string) {
  if (c === 'expected') return 'bg-[#d1fae5] text-[#065f46]'
  if (c?.startsWith('anomaly')) return 'bg-[#fde8e8] text-[#9b1c1c]'
  return 'bg-[#f2f2f7] text-[#6e6e73]'
}

function relTime(ts: string) {
  const diff = Date.now() - new Date(ts).getTime()
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  return new Date(ts).toLocaleDateString()
}

export default function AuditPage() {
  const [records, setRecords] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [did, setDid] = useState('')
  const [tool, setTool] = useState('')
  const [classification, setClassification] = useState('')
  const [selected, setSelected] = useState<any | null>(null)

  async function fetch_() {
    setLoading(true)
    const params = new URLSearchParams({ limit: '200' })
    if (did) params.set('did', did)
    if (tool) params.set('tool_name', tool)
    if (classification) params.set('classification', classification)
    const res = await fetch(`/api/audit?${params}`)
    const data = await res.json()
    setRecords(data.items || [])
    setTotal(data.total || 0)
    setLoading(false)
  }

  useEffect(() => { fetch_() }, [did, tool, classification])

  const inputCls = 'border border-[#d1d1d6] rounded-lg px-3 py-1.5 text-sm outline-none focus:border-[#1d4ed8] bg-white'

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#1c1c1e]">Audit Log</h1>
          <p className="text-sm text-[#6e6e73]">{total} records</p>
        </div>
        <button onClick={fetch_} className="text-sm text-[#1d4ed8] hover:underline">Refresh</button>
      </div>

      <div className="flex flex-wrap gap-3">
        <input value={did} onChange={e => setDid(e.target.value)} placeholder="Filter by DID…" className={`${inputCls} w-64 font-mono text-xs`} />
        <input value={tool} onChange={e => setTool(e.target.value)} placeholder="Tool name…" className={`${inputCls} w-40`} />
        <select value={classification} onChange={e => setClassification(e.target.value)} className={inputCls}>
          <option value="">All classifications</option>
          <option value="expected">expected</option>
          <option value="anomaly">anomaly</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-[#d1d1d6]">
            <tr>
              {['Time', 'DID', 'Tool', 'Classification', 'Status', 'Latency'].map(h => (
                <th key={h} className="text-left text-xs font-medium text-[#6e6e73] px-4 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="text-center py-8 text-sm text-[#6e6e73]">Loading…</td></tr>}
            {!loading && records.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-sm text-[#6e6e73]">No records</td></tr>}
            {records.map((r, i) => (
              <tr key={r.id}
                onClick={() => setSelected(selected?.id === r.id ? null : r)}
                className={`border-b border-[#d1d1d6]/50 cursor-pointer hover:bg-[#f2f2f7] ${i % 2 === 0 ? 'bg-[#f9f9fb]' : ''} ${r.classification?.startsWith('anomaly') ? 'bg-[#fff0ef] hover:bg-[#ffe8e6]' : ''}`}>
                <td className="px-4 py-2.5 text-xs text-[#6e6e73] whitespace-nowrap" title={r.ts}>{relTime(r.ts)}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-[#6e6e73] max-w-[160px] truncate" title={r.did}>{r.did ? r.did.slice(8, 28) + '…' : '—'}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-[#1d4ed8]">{r.tool_name || '—'}</td>
                <td className="px-4 py-2.5">
                  {r.classification && <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${classColor(r.classification)}`}>{r.classification}</span>}
                </td>
                <td className="px-4 py-2.5 text-xs text-[#1c1c1e]">{r.result_status ?? '—'}</td>
                <td className="px-4 py-2.5 text-xs text-[#6e6e73]">{r.latency_ms != null ? `${r.latency_ms}ms` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detail drawer */}
      {selected && (
        <div className="bg-white rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#1c1c1e]">Record detail</h3>
            <button onClick={() => setSelected(null)} className="text-xs text-[#6e6e73] hover:text-[#1c1c1e]">✕ Close</button>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {[
              ['DID', selected.did],
              ['Session', selected.session_id],
              ['Tool', selected.tool_name],
              ['Classification', selected.classification],
              ['Anomaly reason', selected.anomaly_reason],
              ['Status', selected.result_status],
              ['Latency', selected.latency_ms != null ? `${selected.latency_ms}ms` : null],
              ['Timestamp', selected.ts],
            ].filter(([, v]) => v != null).map(([k, v]) => (
              <div key={k as string}>
                <span className="text-xs text-[#6e6e73]">{k}</span>
                <p className="font-mono text-xs text-[#1c1c1e] break-all">{String(v)}</p>
              </div>
            ))}
          </div>
          {selected.tool_args && selected.tool_args !== '{}' && (
            <div>
              <p className="text-xs text-[#6e6e73] mb-1">Arguments</p>
              <pre className="bg-[#f2f2f7] rounded-lg p-3 text-xs text-[#1c1c1e] overflow-x-auto">{JSON.stringify(JSON.parse(selected.tool_args), null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
