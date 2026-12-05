import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import { createEmailDraft, listEmailDrafts, markEmailSent, generateEmailDraft } from '@/services/api'
import { Search, Mail, FileText } from 'lucide-react'

export default function OutreachStudio() {
  const [drafts, setDrafts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [creating, setCreating] = useState(false)

  // Form state
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [jobId, setJobId] = useState('')
  const [tone, setTone] = useState('professional')

  const fetchDrafts = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listEmailDrafts()
      setDrafts(res.data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to load drafts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDrafts()
  }, [])

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    setError(null)
    try {
      await createEmailDraft({
        application_id: undefined,
        recipient,
        subject,
        body,
      })
      setRecipient('')
      setSubject('')
      setBody('')
      await fetchDrafts()
    } catch (err: any) {
      setError(err.message || 'Failed to create draft')
    } finally {
      setCreating(false)
    }
  }

  const handleGenerateDraft = async () => {
    if (!jobId) {
      alert('Please enter a Job ID to generate a draft')
      return
    }
    setCreating(true)
    setError(null)
    try {
      await generateEmailDraft({ job_id: jobId, recipient, subject, tone })
      setRecipient('')
      setSubject('')
      setBody('')
      setJobId('')
      await fetchDrafts()
    } catch (err: any) {
      setError(err.message || 'Failed to generate draft')
    } finally {
      setCreating(false)
    }
  }

  const handleSend = async (id: string) => {
    try {
      await markEmailSent(id)
      fetchDrafts()
    } catch (err: any) {
      alert(err.message || 'Failed to mark as sent')
    }
  }

  const filtered = drafts.filter((d) => {
    const q = searchQuery.toLowerCase()
    return (
      (d.recipient || '').toLowerCase().includes(q) ||
      (d.subject || '').toLowerCase().includes(q) ||
      (d.body || '').toLowerCase().includes(q)
    )
  })

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Outreach Studio
            </h1>
            <p className="font-satoshi text-nb-black mb-8">
              Prepare email drafts and application outreach. You review and send each
              one — nothing is sent automatically.
            </p>
          </div>
          <NeoBrutalistButton variant="black" size="md" onClick={fetchDrafts} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </NeoBrutalistButton>
        </div>

        {error && (
          <div className="mb-6 p-4 border-2 border-nb-black bg-red-100 text-red-900 font-satoshi text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Email Draft Composer */}
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <h2 className="font-cabinet font-bold text-xl text-nb-black mb-6">
              Create Email Draft
            </h2>
            <form onSubmit={handleCreateDraft} className="space-y-4">
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Recipient (explicit — never guessed)
                </label>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="recruiter@company.com"
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
              </div>
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
              </div>
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Body
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-mono text-sm"
                  rows={4}
                />
              </div>
              <NeoBrutalistButton variant="black" size="md" className="w-full" disabled={creating}>
                {creating ? 'Creating Draft...' : 'Create Draft'}
              </NeoBrutalistButton>
            </form>
          </NeoBrutalistCard>

          {/* AI Draft Generator */}
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <h2 className="font-cabinet font-bold text-xl text-nb-black mb-6">
              AI Draft Generator
            </h2>
            <form onSubmit={(e) => { e.preventDefault(); handleGenerateDraft() }} className="space-y-4">
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Job ID
                </label>
                <input
                  type="text"
                  value={jobId}
                  onChange={(e) => setJobId(e.target.value)}
                  placeholder="Enter Job ID"
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
              </div>
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Tone
                </label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                >
                  <option value="professional">Professional</option>
                  <option value="casual">Casual</option>
                </select>
              </div>
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Recipient (optional)
                </label>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="recruiter@company.com"
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
              </div>
              <div>
                <label className="block font-satoshi font-bold text-nb-black text-sm mb-2">
                  Subject (optional)
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
                />
              </div>
              <NeoBrutalistButton variant="black" size="md" className="w-full" disabled={creating}>
                {creating ? 'Generating Draft...' : 'Generate Draft'}
              </NeoBrutalistButton>
            </form>
          </NeoBrutalistCard>
        </div>

        {/* Pending Drafts */}
        <NeoBrutalistCard variant="white" size="large" className="mt-8 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="font-cabinet font-bold text-xl text-nb-black">
              Pending Drafts
            </h2>
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nb-black opacity-50" />
              <input
                type="text"
                placeholder="Search drafts"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border-2 border-nb-black bg-nb-white pl-9 pr-4 py-2 text-sm font-bold focus:border-nb-black/50 outline-none"
              />
            </div>
          </div>

          <div>
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-nb-black opacity-60">
                <div className="text-4xl mb-2">📭</div>
                <p className="font-cabinet font-bold text-lg">No drafts found</p>
                <p className="font-satoshi text-sm mt-2">Create your first email draft above.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filtered.map((d) => (
                  <NeoBrutalistCard
                    key={d.id}
                    variant="white"
                    size="standard"
                    className="p-4 mb-2"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="font-medium text-sm text-nb-black">
                        {d.subject || 'Email Draft'}
                      </div>
                      <NeoBrutalistPill variant="blue">
                        {d.status || 'Draft'}
                      </NeoBrutalistPill>
                    </div>
                    <div className="text-sm text-nb-black mb-2">
                      To: {d.recipient || '—'}
                    </div>
                    <div className="text-xs text-nb-black opacity-70 truncate max-w-full">
                      {d.body || '—'}
                    </div>
                    <div className="flex gap-2 mt-2">
                      {!d.sent_at && (
                        <button
                          onClick={() => handleSend(d.id)}
                          className="px-3 py-1 bg-nb-black text-nb-white text-xs font-bold uppercase border border-nb-black hover:bg-nb-yellow hover:text-nb-black transition-colors"
                        >
                          Mark Sent
                        </button>
                      )}
                      {d.sent_at && (
                        <span className="text-xs font-satoshi text-nb-green-500 font-bold">Sent</span>
                      )}
                    </div>
                  </NeoBrutalistCard>
                ))}
              </div>
            )}
          </div>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
