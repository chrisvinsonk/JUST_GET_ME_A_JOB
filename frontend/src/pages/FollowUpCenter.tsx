import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import { listFollowUps, markFollowUpSent } from '@/services/api'
import { Search } from 'lucide-react'

export default function FollowUpCenter() {
  const [followUps, setFollowUps] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchFollowUps = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listFollowUps()
      setFollowUps(res.data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to load follow-ups')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFollowUps()
  }, [])

  const handleSend = async (id: string) => {
    try {
      await markFollowUpSent(id)
      fetchFollowUps()
    } catch (err: any) {
      alert(err.message || 'Failed to mark as sent')
    }
  }

  const filtered = followUps.filter((fu) => {
    const q = searchQuery.toLowerCase()
    return (
      (fu.draft_body || '').toLowerCase().includes(q) ||
      (fu.status || '').toLowerCase().includes(q)
    )
  })

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Follow-Up Center
            </h1>
            <p className="font-satoshi text-nb-black mb-8">
              Follow-up drafts are prepared 5 calendar days after confirmed submission
              (configurable). Drafts are suppressed when a reply or status change exists.
              You review and send each one.
            </p>
          </div>
          <NeoBrutalistButton variant="black" size="md" onClick={fetchFollowUps} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </NeoBrutalistButton>
        </div>

        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nb-black opacity-50" />
            <input
              type="text"
              placeholder="Search follow-ups"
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
            {error}
          </div>
        )}

        <div>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-nb-black border-t-transparent"></div>
                <p className="font-satoshi text-sm text-nb-black">Loading follow-ups</p>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <NeoBrutalistCard variant="white" size="large" className="p-12 text-center">
              <div className="text-4xl mb-2">📭</div>
              <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">
                No follow-ups found
              </h3>
              <p className="font-satoshi text-nb-black text-sm opacity-70">
                No follow-up drafts match your search. Generate one from the Application Tracker.
              </p>
            </NeoBrutalistCard>
          ) : (
            <div className="space-y-4">
              {filtered.map((fu) => (
                <NeoBrutalistCard
                  key={fu.id}
                  variant="white"
                  size="standard"
                  className="p-6"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="font-satoshi font-bold text-nb-black">
                        Follow-up #{fu.id ? fu.id.slice(0, 8) : 'unknown'}
                      </div>
                      <div className="font-satoshi text-xs text-nb-black opacity-70">
                        {fu.scheduled_date || '—'}
                      </div>
                    </div>
                    <NeoBrutalistPill variant="blue">
                      {fu.status || 'Draft'}
                    </NeoBrutalistPill>
                  </div>
                  <div className="font-satoshi text-nb-black mb-4">
                    {fu.draft_body || 'No draft body'}
                  </div>
                  <div className="flex gap-4">
                    <NeoBrutalistButton
                      variant="black"
                      size="sm"
                      onClick={() => handleSend(fu.id)}
                      disabled={fu.status === 'sent'}
                    >
                      {fu.status === 'sent' ? 'Sent' : 'Mark Sent'}
                    </NeoBrutalistButton>
                    <NeoBrutalistButton variant="white" size="sm">
                      Snooze 3 days
                    </NeoBrutalistButton>
                    <NeoBrutalistButton variant="white" size="sm">
                      Dismiss
                    </NeoBrutalistButton>
                  </div>
                </NeoBrutalistCard>
              ))}
            </div>
          )}
        </div>

        <NeoBrutalistCard variant="sage" size="standard" className="p-6 mt-8">
          <h3 className="font-cabinet font-bold text-sm text-nb-black mb-3">
            Follow-Up Rules
          </h3>
          <ul className="space-y-3 text-nb-black font-satoshi text-sm">
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Default: 5 calendar days after confirmed submission (configurable in Settings).
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Suppressed when a reply or status change exists.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Draft only — you review and send each follow-up.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No repeated automatic follow-up.
            </li>
          </ul>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
