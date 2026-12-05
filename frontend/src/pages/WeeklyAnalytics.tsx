import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { api } from '@/services/api'

export default function WeeklyAnalytics() {
  const [stats, setStats] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get('/analytics/weekly')
      .then(res => setStats(res.data))
      .catch(err => setError(err.message || 'Failed to load analytics'))
  }, [])

  if (error) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 py-8">
          <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-4">
            Analytics
          </h1>
          <div className="p-6 border-2 border-nb-black bg-red-100 text-red-900 font-satoshi text-sm">
            Error loading analytics: {error}
          </div>
        </div>
      </Layout>
    )
  }

  if (!stats) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 py-8">
          <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-4">
            Analytics
          </h1>
          <div className="font-satoshi text-sm text-nb-black">Loading analytics…</div>
        </div>
      </Layout>
    )
  }

  const t = stats?.tracker || {}
  const f = stats?.funnel || {}
  const s = stats?.scan || {}

  // Build status distribution
  const byStatus: Record<string, number> = (t.byStatus || {}) as Record<string, number>
  const totalTracked = t.total || 0
  const responseRate = f.responseRate ?? 0
  const interviewRate = f.interviewRate ?? 0
  const offerRate = f.offerRate ?? 0

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-2">
          Analytics
        </h1>
        <p className="font-satoshi text-sm text-nb-black opacity-80 mb-8 max-w-2xl">
          How your job search pipeline is doing: what you&apos;ve tracked, where you stand
          right now, and what&apos;s converted.
        </p>

        {/* Key metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <NeoBrutalistCard variant="white" size="standard" className="p-6">
            <div className="text-3xl font-cabinet font-bold text-nb-black">{totalTracked}</div>
            <div className="font-satoshi text-xs uppercase tracking-tighter opacity-70 mt-1">
              Jobs Tracked
            </div>
          </NeoBrutalistCard>
          <NeoBrutalistCard variant="white" size="standard" className="p-6">
            <div className="text-3xl font-cabinet font-bold text-nb-black">{responseRate}%</div>
            <div className="font-satoshi text-xs uppercase tracking-tighter opacity-70 mt-1">
              Response Rate
            </div>
          </NeoBrutalistCard>
          <NeoBrutalistCard variant="white" size="standard" className="p-6">
            <div className="text-3xl font-cabinet font-bold text-nb-black">{interviewRate}%</div>
            <div className="font-satoshi text-xs uppercase tracking-tighter opacity-70 mt-1">
              Interview Rate
            </div>
          </NeoBrutalistCard>
          <NeoBrutalistCard variant="white" size="standard" className="p-6">
            <div className="text-3xl font-cabinet font-bold text-nb-black">{offerRate}%</div>
            <div className="font-satoshi text-xs uppercase tracking-tighter opacity-70 mt-1">
              Offer Rate
            </div>
          </NeoBrutalistCard>
        </div>

        {/* Status distribution */}
        <NeoBrutalistCard variant="white" size="large" className="p-8 mb-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="font-cabinet font-bold text-xl text-nb-black">
                Where Your Jobs Stand
              </h2>
              <p className="font-satoshi text-xs text-nb-black opacity-70 mt-1">
                Current status of every tracked job.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {Object.entries(byStatus)
              .filter(([, count]) => (count || 0) > 0)
              .map(([status, count]: [string, number]) => (
                <div key={status} className="flex items-center justify-between border-b border-nb-black pb-2 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="font-satoshi font-bold text-nb-black text-sm uppercase">
                      {status.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-nb-black opacity-60">{count}</span>
                  </div>
                  <div className="w-full h-2 bg-nb-gray-f4f4f5 border border-nb-black mt-1 overflow-hidden">
                    <div
                      className="bg-nb-black h-full"
                      style={{ width: `${Math.round((count || 0) / Math.max(totalTracked, 1) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </NeoBrutalistCard>

        {/* Activity */}
        <NeoBrutalistCard variant="white" size="large" className="p-8 mb-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="font-cabinet font-bold text-xl text-nb-black">
                Scanning Activity
              </h2>
              <p className="font-satoshi text-xs text-nb-black opacity-70 mt-1">
                Jobs discovered by your scanner and companies found.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-4 border-2 border-nb-black bg-nb-yellow text-center">
              <div className="text-2xl font-cabinet font-bold text-nb-black">{s.added ?? 0}</div>
              <div className="font-satoshi text-xs uppercase font-bold mt-1">Jobs Added</div>
            </div>
            <div className="p-4 border-2 border-nb-black bg-nb-white text-center">
              <div className="text-2xl font-cabinet font-bold text-nb-black">{s.distinctCompanies ?? 0}</div>
              <div className="font-satoshi text-xs uppercase font-bold mt-1">Companies Found</div>
            </div>
            <div className="p-4 border-2 border-nb-black bg-nb-white text-center">
              <div className="text-2xl font-cabinet font-bold text-nb-black">{s.totalRecorded ?? 0}</div>
              <div className="font-satoshi text-xs uppercase font-bold mt-1">Jobs Recorded</div>
            </div>
          </div>

          {s.firstSeen && (
            <div className="mt-6 pt-4 border-t-2 border-nb-black">
              <p className="font-satoshi text-xs text-nb-black opacity-70">
                First scan: {s.firstSeen}&nbsp;&nbsp;|&nbsp;&nbsp;Last scan: {s.lastSeen ?? '—'}
              </p>
            </div>
          )}
        </NeoBrutalistCard>

        {/* Conversion funnel */}
        <NeoBrutalistCard variant="white" size="large" className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="font-cabinet font-bold text-xl text-nb-black">
                Conversion Funnel
              </h2>
              <p className="font-satoshi text-xs text-nb-black opacity-70 mt-1">
                How far your tracked jobs progress through the pipeline.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-nb-black pb-4 last:border-0">
              <div className="flex items-center gap-3">
                <span className="font-satoshi font-bold text-nb-black text-sm uppercase">
                  Applied
                </span>
                <span className="text-xs text-nb-black opacity-60">{f.everApplied ?? 0}</span>
              </div>
              <div className="w-full h-2 bg-nb-gray-f4f4f5 border border-nb-black mt-2 overflow-hidden">
                <div className="bg-nb-black h-full" style={{ width: '100%' }}></div>
              </div>
            </div>
            <div className="flex items-center justify-between border-b border-nb-black pb-4 last:border-0">
              <div className="flex items-center gap-3">
                <span className="font-satoshi font-bold text-nb-black text-sm uppercase">
                  Responded
                </span>
                <span className="text-xs text-nb-black opacity-60">{f.everResponded ?? 0}</span>
              </div>
              <div className="w-full h-2 bg-nb-gray-f4f4f5 border border-nb-black mt-2 overflow-hidden">
                <div className="bg-nb-yellow h-full" style={{ width: `${responseRate}%` }}></div>
              </div>
            </div>
            <div className="flex items-center justify-between border-b border-nb-black pb-4 last:border-0">
              <div className="flex items-center gap-3">
                <span className="font-satoshi font-bold text-nb-black text-sm uppercase">
                  Interview
                </span>
                <span className="text-xs text-nb-black opacity-60">{f.everInterview ?? 0}</span>
              </div>
              <div className="w-full h-2 bg-nb-gray-f4f4f5 border border-nb-black mt-2 overflow-hidden">
                <div className="bg-nb-sage h-full" style={{ width: `${interviewRate}%` }}></div>
              </div>
            </div>
            <div className="flex items-center justify-between pb-2">
              <div className="flex items-center gap-3">
                <span className="font-satoshi font-bold text-nb-black text-sm uppercase">
                  Offer
                </span>
                <span className="text-xs text-nb-black opacity-60">{f.everOffer ?? 0}</span>
              </div>
              <div className="w-full h-2 bg-nb-gray-f4f4f5 border border-nb-black mt-2 overflow-hidden">
                <div className="bg-nb-black h-full" style={{ width: `${offerRate}%` }}></div>
              </div>
            </div>
          </div>

          <p className="mt-4 pt-4 border-t-2 border-nb-black text-sm font-satoshi text-nb-black opacity-70">
            Rates are calculated against jobs that reached Applied or beyond. Small sample sizes may
            not be representative.
          </p>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
