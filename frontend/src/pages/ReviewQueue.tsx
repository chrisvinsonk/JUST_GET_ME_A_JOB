import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import { listReviewQueue, reviewQueueItem } from '@/services/api'
import { Search } from 'lucide-react'

export default function ReviewQueue() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchQueue = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listReviewQueue()
      setItems(res.data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to load review queue')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchQueue()
  }, [])

  const handleReview = async (id: string, decision: 'approve' | 'reject') => {
    try {
      await reviewQueueItem(id, { user_decision: decision })
      fetchQueue()
    } catch (err: any) {
      alert(err.message || `Failed to ${decision} queue item`)
    }
  }

  const filtered = items.filter((item) => {
    const q = searchQuery.toLowerCase()
    return (
      (item.job_id || '').toLowerCase().includes(q) ||
      (item.application_id || '').toLowerCase().includes(q)
    )
  })

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Review Queue
            </h1>
            <p className="font-satoshi text-nb-black mb-8">
              Application packets ready for your review. You must explicitly approve
              each packet before submission.
            </p>
          </div>
          <NeoBrutalistButton variant="black" size="md" onClick={fetchQueue} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </NeoBrutalistButton>
        </div>

        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nb-black opacity-50" />
            <input
              type="text"
              placeholder="Search review queue"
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
                <p className="font-satoshi text-sm text-nb-black">Loading review queue</p>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <NeoBrutalistCard variant="white" size="large" className="p-12 text-center">
              <div className="text-4xl mb-2">📋</div>
              <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">
                No items in review queue
              </h3>
              <p className="font-satoshi text-nb-black text-sm opacity-70">
                No application packets are awaiting your review.
              </p>
            </NeoBrutalistCard>
          ) : (
            <div className="space-y-4">
              {filtered.map((item) => (
                <NeoBrutalistCard
                  key={item.id}
                  variant="white"
                  size="standard"
                  className="p-6"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="font-satoshi font-bold text-nb-black">
                        Review #{item.id ? item.id.slice(0, 8) : 'unknown'}
                      </div>
                      <div className="font-satoshi text-xs text-nb-black opacity-70">
                        {item.job_id || item.application_id || '—'}
                      </div>
                    </div>
                    <NeoBrutalistPill variant="blue">
                      Pending review
                    </NeoBrutalistPill>
                  </div>
                  <div className="flex gap-4">
                    <NeoBrutalistButton
                      variant="black"
                      size="sm"
                      onClick={() => handleReview(item.id, 'approve')}
                      disabled={item.reviewed_by_user}
                    >
                      Approve Packet
                    </NeoBrutalistButton>
                    <NeoBrutalistButton variant="white" size="sm" onClick={() => handleReview(item.id, 'reject')} disabled={item.reviewed_by_user}>
                      Reject
                    </NeoBrutalistButton>
                  </div>
                </NeoBrutalistCard>
              ))}
            </div>
          )}
        </div>

        <NeoBrutalistCard variant="sage" size="standard" className="p-6 mt-8">
          <h3 className="font-cabinet font-bold text-sm text-nb-black mb-3">
            Review Rules
          </h3>
          <ul className="space-y-3 text-nb-black font-satoshi text-sm">
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              You must review and explicitly approve each packet before submission.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No auto-submit — you make the final call.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Approved packets move to 'prepared' status, ready for your submission.
            </li>
          </ul>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
