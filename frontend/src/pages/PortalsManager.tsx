import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { api } from '@/services/api'

type Company = { name: string; enabled: boolean; host: string; status?: string; detail?: string }

const TONE: Record<string, { dot: string; label: string; chip: string }> = {
  live: { dot: "bg-emerald-500", label: "live", chip: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-400" },
  empty: { dot: "bg-amber-500", label: "live · empty", chip: "bg-amber-500/15 text-amber-800 dark:text-amber-400" },
  broken: { dot: "bg-red-500", label: "broken", chip: "bg-red-500/15 text-red-700 dark:text-red-400" },
  skipped: { dot: "bg-zinc-400", label: "no ATS", chip: "bg-surface-hover text-muted" },
}

export default function PortalsManager() {
  const [portalsData, setPortalsData] = useState<any>(null)
  const [yamlText, setYamlText] = useState<string>('')
  const [health, setHealth] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<'companies' | 'boards' | 'streams' | 'raw'>('companies')

  const fetchPortals = async () => {
    try {
      setLoading(true)
      const res = await api.get('/portals/')
      setPortalsData(res.data)
      setYamlText(JSON.stringify(res.data, null, 2))
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPortals()
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)
      const parsed = JSON.parse(yamlText)
      await api.post('/portals/save', parsed)
      alert('portals.yml saved successfully!')
      fetchPortals()
    } catch (err: any) {
      alert('Failed to save: ' + (err.message || 'Invalid JSON format'))
    } finally {
      setSaving(false)
    }
  }

  const handleHealthCheck = async () => {
    try {
      setLoading(true)
      const res = await api.post('/portals/health-check')
      setHealth(res.data)
    } catch (err: any) {
      alert('Health check failed: ' + err.message)
    } finally {
      setLoading(false)
  }
  }

  const companies: Company[] = portalsData?.tracked_companies || []
  const jobBoards = portalsData?.job_boards || []
  const streams = portalsData?.searxng?.streams || []
  const activeCount = companies.filter((c) => c.enabled !== false).length
  const pausedCount = companies.filter((c) => c.enabled === false).length

  // Merge health-check status onto companies by name
  const statusByName = new Map<string, { status: string; detail: string }>()
  if (health?.companies) {
    for (const c of health.companies) {
      statusByName.set(c.name, { status: c.status, detail: c.detail })
    }
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Portals & Search Streams
            </h1>
            <p className="font-satoshi text-sm text-nb-black opacity-80 mt-2 max-w-2xl">
              The companies watched for new roles. Run a health check to catch company boards that have quietly broken. Backed by <code className="bg-nb-white px-1 border border-nb-black">portals.yml</code>.
            </p>
            <div className="mt-3 font-satoshi text-xs font-bold text-nb-black bg-nb-white inline-block px-3 py-1 border-2 border-nb-black shadow-[2px_2px_0px_0px_#000]">
              {companies.length} scanned · {pausedCount} paused · {activeCount} active
            </div>
          </div>
          <div className="flex gap-3">
            <NeoBrutalistButton variant="white" size="md" onClick={handleHealthCheck} disabled={loading}>
              {loading ? 'Running Check...' : 'Check Portal Health'}
            </NeoBrutalistButton>
            <NeoBrutalistButton variant="black" size="md" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </NeoBrutalistButton>
          </div>
        </div>

        {health && (
          <NeoBrutalistCard variant="yellow" size="standard" className="p-6 mb-8">
            <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">Health Check Results</h3>
            {health.status === 'error' && (
              <p className="font-satoshi text-sm text-nb-black opacity-70">{health.message}</p>
            )}
            {health.available && health.configured && (
              <>
                <p className="font-satoshi text-sm text-nb-black opacity-70 mb-3">
                  {health.summary}
                </p>
              </>
            )}
          </NeoBrutalistCard>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b-2 border-nb-black pb-4 overflow-x-auto">
          <button
            onClick={() => setActiveTab('companies')}
            className={`px-4 py-2 font-cabinet font-bold text-sm uppercase tracking-tight border-2 border-nb-black ${activeTab === 'companies' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
          >
            Tracked Companies ({companies.length})
          </button>
          <button
            onClick={() => setActiveTab('boards')}
            className={`px-4 py-2 font-cabinet font-bold text-sm uppercase tracking-tight border-2 border-nb-black ${activeTab === 'boards' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
          >
            Job Boards ({jobBoards.length})
          </button>
          <button
            onClick={() => setActiveTab('streams')}
            className={`px-4 py-2 font-cabinet font-bold text-sm uppercase tracking-tight border-2 border-nb-black ${activeTab === 'streams' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
          >
            SearXNG Streams ({streams.length})
          </button>
          <button
            onClick={() => setActiveTab('raw')}
            className={`px-4 py-2 font-cabinet font-bold text-sm uppercase tracking-tight border-2 border-nb-black ${activeTab === 'raw' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
          >
            Raw portals.yml JSON
          </button>
        </div>

        {activeTab === 'companies' && (
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {companies.map((c, i) => {
                const st = statusByName.get(c.name)
                const t = st ? TONE[st.status as keyof typeof TONE] : TONE.skipped
                return (
                  <div key={`${i}-${c.name}`} className={`p-4 border-2 border-nb-black flex justify-between items-center ${c.enabled !== false ? 'bg-nb-white' : 'bg-nb-gray-f4f4f5 opacity-60'}`}>
                    <div>
                      <div className="font-cabinet font-bold text-nb-black">{c.name}</div>
                      <div className="font-mono text-xs text-nb-black opacity-70 truncate max-w-[200px]">{c.host}</div>
                      {st && <div className="font-mono text-[10px] text-nb-black opacity-60 mt-1">{st.detail}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-xs font-bold uppercase border border-nb-black ${t.chip}`}>
                        {t.label}
                      </span>
                      <span className={`px-2 py-0.5 text-xs font-bold uppercase border border-nb-black ${c.enabled !== false ? 'bg-nb-sage text-nb-black' : 'bg-nb-black text-nb-white'}`}>
                        {c.enabled !== false ? 'active' : 'paused'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </NeoBrutalistCard>
        )}

        {activeTab === 'boards' && (
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {jobBoards.map((b: any, i: number) => (
                <div key={i} className={`p-4 border-2 border-nb-black flex justify-between items-center ${b.enabled !== false ? 'bg-nb-yellow' : 'bg-nb-gray-f4f4f5 opacity-60'}`}>
                  <div>
                    <div className="font-cabinet font-bold text-nb-black">{b.name}</div>
                    <div className="font-mono text-xs text-nb-black opacity-70 truncate max-w-[300px]">{b.careers_url || b.api || b.notes}</div>
                  </div>
                  <span className={`px-2 py-0.5 text-xs font-bold uppercase border border-nb-black ${b.enabled !== false ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}>
                    {b.provider || 'board'}
                  </span>
                </div>
              ))}
            </div>
          </NeoBrutalistCard>
        )}

        {activeTab === 'streams' && (
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <div className="space-y-4">
              {streams.map((s: any, i: number) => (
                <div key={i} className="p-4 border-2 border-nb-black bg-nb-yellow flex justify-between items-center">
                  <div>
                    <div className="font-cabinet font-bold text-nb-black">SearXNG · {s.name || s.engine || `Stream ${i+1}`}</div>
                    <div className="font-mono text-xs text-nb-black mt-1">Query: {s.query || JSON.stringify(s.searxng || s)}</div>
                  </div>
                  <span className="px-3 py-1 bg-nb-black text-nb-white font-bold text-xs uppercase">stream active</span>
                </div>
              ))}
            </div>
          </NeoBrutalistCard>
        )}

        {activeTab === 'raw' && (
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <label className="block font-cabinet font-bold text-nb-black mb-2">Edit portals.yml configuration JSON</label>
            <textarea
              className="w-full h-96 p-4 border-2 border-nb-black bg-nb-charcoal text-nb-white font-mono text-xs focus:outline-none"
              value={yamlText}
              onChange={(e) => setYamlText(e.target.value)}
            />
            <div className="mt-4 flex justify-end">
              <NeoBrutalistButton variant="black" size="md" onClick={handleSave} disabled={saving}>
                Save Changes to portals.yml
              </NeoBrutalistButton>
            </div>
          </NeoBrutalistCard>
        )}
      </div>
    </Layout>
  )
}
