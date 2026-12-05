import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import { CheckCircle2, Minus } from 'lucide-react'
import { listApplications, confirmApplication } from '@/services/api'
import { Search } from 'lucide-react'

const PIPELINE_STAGES = [
  { key: 'discovered', label: '1. Discovered', color: 'bg-nb-white' },
  { key: 'platform_confirmed', label: '2. Platform Confirmed', color: 'bg-nb-sage' },
  { key: 'in_progress', label: '3. In Progress / Interview', color: 'bg-nb-yellow' },
  { key: 'withdrawn', label: '4. Withdrawn / Closed', color: 'bg-nb-charcoal text-nb-white' },
]

export default function ApplicationTracker() {
  const [view, setView] = useState<'table' | 'pipeline'>('pipeline')
  const [applications, setApplications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchApps = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listApplications()
      setApplications(res.data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to fetch applications')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchApps()
  }, [])

  const handleConfirm = async (id: string) => {
    try {
      await confirmApplication(id, { confirmed: true })
      fetchApps()
    } catch (err: any) {
      alert(err.message || 'Failed to confirm submission')
    }
  }

  const filteredApps = applications.filter((app) => {
    const q = searchQuery.toLowerCase()
    return (
      (app.company || '').toLowerCase().includes(q) ||
      (app.title || '').toLowerCase().includes(q) ||
      (app.status || '').toLowerCase().includes(q) ||
      (app.channel || '').toLowerCase().includes(q)
    )
  })

  const stageApps = (stageKey: string) => {
    return filteredApps.filter((app) => {
      if (stageKey === 'discovered') return app.status === 'discovered'
      if (stageKey === 'platform_confirmed') return app.status === 'platform_confirmed' || app.status === 'applied'
      if (stageKey === 'in_progress') return app.status === 'in_progress' || app.status === 'interview' || app.status === 'prep'
      if (stageKey === 'withdrawn') return app.status === 'withdrawn' || app.status === 'rejected'
      return false
    })
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Application Tracker
            </h1>
            <p className="font-satoshi text-sm text-nb-black opacity-80 mt-2">
              Track your applications through every stage of the pipeline.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setView('pipeline')}
              className={`px-4 py-2 text-sm font-bold font-satoshi uppercase tracking-tighter border-2 border-nb-black ${view === 'pipeline' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
            >
              Pipeline View
            </button>
            <button
              onClick={() => setView('table')}
              className={`px-4 py-2 text-sm font-bold font-satoshi uppercase tracking-tighter border-2 border-nb-black ${view === 'table' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
            >
              Table View
            </button>
          </div>
        </div>

        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nb-black opacity-50" />
            <input
              type="text"
              placeholder="Search by company, role, status, or channel"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-md border-2 border-nb-black bg-nb-white pl-9 pr-4 py-2 text-sm font-bold focus:border-nb-black/50 outline-none"
            />
          </div>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="px-2 py-1 text-xs font-bold text-nb-red-500"
            >
              Clear
            </button>
          )}
        </div>

        {error && (
          <div className="mb-6 p-4 border-2 border-nb-black bg-red-100 text-red-900 font-satoshi text-sm">
            API Connection note: {error}. Showing fallback workbench data.
          </div>
        )}

        {view === 'pipeline' ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {PIPELINE_STAGES.map((stage) => {
              const stageApps = stageApps(stage.key)
              return (
                <div key={stage.key} className="border-2 border-nb-black bg-nb-white p-4 flex flex-col gap-4 shadow-[4px_4px_0px_0px_#000]">
                  <div className={`font-cabinet font-bold text-sm uppercase tracking-tight p-2 border-2 border-nb-black ${stage.color} flex justify-between items-center`}>
                    <span>{stage.label}</span>
                    <span className="px-2 py-0.5 bg-nb-black text-nb-white text-xs rounded-full">
                      {stageApps.length}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3 min-h-[300px]">
                    {stageApps.length === 0 ? (
                      <div className="text-xs font-satoshi text-nb-black opacity-50 text-center py-12">
                        No applications in this stage
                      </div>
                    ) : (
                      stageApps.map((app) => (
                        <div key={app.id || app.company} className="border-2 border-nb-black p-3 bg-nb-yellow flex flex-col gap-2 shadow-[2px_2px_0px_0px_#000]">
                          <div className="font-cabinet font-bold text-nb-black text-sm">
                            {app.company}
                          </div>
                          <div className="font-satoshi text-xs text-nb-black">
                            {app.title}
                          </div>
                          <div className="flex justify-between items-center mt-2 pt-2 border-t border-nb-black">
                            <span className="text-[10px] uppercase font-bold px-2 py-0.5 border border-nb-black bg-nb-white">
                              {app.channel || 'platform'}
                            </span>
                            {!app.confirmed_by_user && (
                              <button
                                onClick={() => handleConfirm(app.id)}
                                className="text-[10px] font-bold underline hover:text-nb-yellow"
                              >
                                Confirm
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="overflow-x-auto border-2 border-nb-black bg-nb-white shadow-[4px_4px_0px_0px_#000]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-nb-black bg-nb-yellow">
                  <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Company</th>
                  <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Role</th>
                  <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Status</th>
                  <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Channel</th>
                  <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Confirmed</th>
                  <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredApps.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-8 text-center font-satoshi text-nb-black opacity-60">
                      No applications match your search.
                    </td>
                  </tr>
                ) : (
                  filteredApps.map((app) => (
                    <tr key={app.id || app.company} className="border-b border-nb-black">
                      <td className="py-4 px-4 font-satoshi font-bold text-nb-black">{app.company}</td>
                      <td className="py-4 px-4 font-satoshi text-nb-black">{app.title}</td>
                      <td className="py-4 px-4">
                        <NeoBrutalistPill variant={app.status === 'platform_confirmed' ? 'green' : 'yellow'}>
                          {app.status}
                        </NeoBrutalistPill>
                      </td>
                      <td className="py-4 px-4 font-satoshi text-nb-black">{app.channel || 'platform'}</td>
                      <td className="py-4 px-4 text-center font-bold">
                        {app.confirmed_by_user ? <CheckCircle2 className="w-3 h-3 text-nb-green-500" /> : <Minus className="w-3 h-3 text-nb-black opacity-40" />}
                      </td>
                      <td className="py-4 px-4">
                        {!app.confirmed_by_user ? (
                          <button
                            onClick={() => handleConfirm(app.id)}
                            className="px-3 py-1 bg-nb-black text-nb-white text-xs font-bold uppercase border border-nb-black hover:bg-nb-yellow hover:text-nb-black transition-colors"
                          >
                            Confirm Submission
                          </button>
                        ) : (
                          <span className="text-xs font-satoshi opacity-70">Completed</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <NeoBrutalistCard variant="sage" size="standard" className="p-6 mt-8">
          <h3 className="font-cabinet font-bold text-sm text-nb-black mb-3">
            Pipeline Execution Rules
          </h3>
          <ul className="space-y-3 text-nb-black font-satoshi text-sm">
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Jobs move through stages: Discovered → Platform Confirmed → In Progress → Withdrawn/Closed.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Clicking "Confirm" submits your application confirmation to the backend API (/api/applications/confirm).
            </li>
          </ul>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
