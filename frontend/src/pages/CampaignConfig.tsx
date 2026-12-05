import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { listCampaigns, createCampaign } from '@/services/api'
import { Search } from 'lucide-react'
import { Search } from 'lucide-react'

export default function CampaignConfig() {
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Form state
  const [name, setName] = useState('')
  const [dailyTarget, setDailyTarget] = useState('')
  const [filters, setFilters] = useState('')

  const fetchCampaigns = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listCampaigns()
      setCampaigns(res.data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to load campaigns')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCampaigns()
  }, [])

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    setError(null)
    try {
      const filtersObj = filters ? JSON.parse(filters) : undefined
      await createCampaign({
        name,
        daily_target: parseInt(dailyTarget) || 50,
        filters: filtersObj,
      })
      setName('')
      setDailyTarget('')
      setFilters('')
      await fetchCampaigns()
    } catch (err: any) {
      setError(err.message || 'Failed to create campaign')
    } finally {
      setCreating(false)
    }
  }

  const [creating, setCreating] = useState(false)

  const filtered = campaigns.filter((c: any) => {
    const q = searchQuery.toLowerCase()
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.status || '').toLowerCase().includes(q)
    )
  })

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Campaign Configuration
            </h1>
            <p className="font-satoshi text-nb-black mb-8">
              Create and manage application campaigns. A campaign groups related
              job applications with shared targeting filters.
            </p>
          </div>
          <NeoBrutalistButton variant="black" size="md" onClick={fetchCampaigns} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </NeoBrutalistButton>
        </div>

        {error && (
          <div className="mb-6 p-4 border-2 border-nb-black bg-red-100 text-red-900 font-satoshi text-sm">
            {error}
          </div>
        )}

        {/* Search bar */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nb-black opacity-50" />
            <input
              type="text"
              placeholder="Search campaigns by name or status…"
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Create Campaign Form */}
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <h2 className="font-cabinet font-bold text-xl text-nb-black mb-6">
              Create Campaign
            </h2>
            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Campaign Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Q1 Software Engineering Applications"
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
              </div>

              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Daily Application Target
                </label>
                <input
                  type="number"
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(e.target.value)}
                  min="1"
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
                <p className="font-satoshi text-xs text-nb-black mt-1 opacity-70">
                  Configurable target — not a hard cap. Planning target only.
                </p>
              </div>

              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Filters (JSON)
                </label>
                <textarea
                  value={filters}
                  onChange={(e) => setFilters(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-mono text-sm"
                  rows={3}
                  placeholder='{"locations": ["remote", "NYC"], "roles": ["software engineer"]}'
                />
              </div>

              <NeoBrutalistButton variant="black" size="md" className="w-full" disabled={creating}>
                {creating ? 'Creating Campaign...' : 'Create Campaign'}
              </NeoBrutalistButton>
            </form>
          </NeoBrutalistCard>

          {/* Campaigns List */}
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <h2 className="font-cabinet font-bold text-xl text-nb-black mb-6">
              Campaigns
            </h2>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-8 h-8 rounded-full border-2 border-nb-black border-t-transparent"></div>
                  <p className="font-satoshi text-sm text-nb-black">Loading campaigns…</p>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-nb-black opacity-60">
                <div className="text-4xl mb-2">📭</div>
                <h3 className="font-cabinet font-bold text-lg">No campaigns found</h3>
                <p className="font-satoshi text-sm mt-2">Create your first campaign above.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filtered.map((campaign: any) => (
                  <NeoBrutalistCard
                    key={campaign.id}
                    variant="white"
                    size="standard"
                    className="p-6"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="font-satoshi font-bold text-nb-black text-lg">
                          {campaign.name}
                        </div>
                        <div className="font-satoshi text-xs text-nb-black opacity-70">
                          {campaign.status || 'draft'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-cabinet font-bold text-nb-black">
                          {campaign.daily_target ?? 0}
                        </div>
                        <div className="font-satoshi text-xs text-nb-black opacity-70 uppercase">
                          daily target
                        </div>
                      </div>
                    </div>
                    {campaign.filters && (
                      <div className="text-xs text-nb-black opacity-70 mt-3 font-mono truncate">
                        {JSON.stringify(campaign.filters)}
                      </div>
                    )}
                    <div className="text-xs text-nb-black opacity-50 mt-3">
                      Jobs discovered: {campaign.jobs_discovered ?? 0} | Unique: {campaign.jobs_unique ?? 0} | Scored: {campaign.jobs_scored ?? 0}
                    </div>
                  </NeoBrutalistCard>
                ))}
              </div>
            )}
          </NeoBrutalistCard>
        </div>

        <NeoBrutalistCard variant="sage" size="standard" className="p-6 mt-8">
          <h3 className="font-cabinet font-bold text-sm text-nb-black mb-3">
            Campaign Guidelines
          </h3>
          <ul className="space-y-3 text-nb-black font-satoshi text-sm">
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Daily target is a planning target, not a guarantee of available jobs.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Match scores control ranking — low-scoring jobs are still visible.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No application is submitted without your explicit confirmation.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Follow-ups default to 5 calendar days, draft only.
            </li>
          </ul>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
