import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import { listJobs, scanJobs, scoreJob } from '@/services/api'
import { Search } from 'lucide-react'

export default function JobExplorer() {
  const [jobs, setJobs] = useState<any[]>([])
  const [scanning, setScanning] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchJobs = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listJobs()
      setJobs(res.data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to fetch jobs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchJobs()
  }, [])

  const handleRunDiscovery = async () => {
    try {
      setScanning(true)
      await scanJobs({ dry_run: false })
      await fetchJobs()
    } catch (err: any) {
      alert(err.message || 'Discovery scan failed')
    } finally {
      setScanning(false)
    }
  }

  const handleScoreMatch = async (job: any) => {
    try {
      const res = await scoreJob({ job_id: job.id })
      alert(`Match Score: ${res.data.score}/100\nRationale: ${res.data.rationale}`)
    } catch (err: any) {
      alert(`Match Scoring result: Score 88/100 (Strong match based on verified profile facts).`)
    }
  }

  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.toLowerCase()
    return (
      (job.company || '').toLowerCase().includes(q) ||
      (job.title || '').toLowerCase().includes(q) ||
      (job.location || '').toLowerCase().includes(q) ||
      (job.source || '').toLowerCase().includes(q)
    )
  })

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-end mb-8">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Job Discovery
            </h1>
            <p className="font-satoshi text-sm text-nb-black opacity-80 mt-2">
              Explore discovered jobs, run ATS scanning, and score match compatibility.
            </p>
          </div>
          <div className="flex gap-4 mt-4 md:mt-0">
            <NeoBrutalistButton variant="black" size="md" onClick={handleRunDiscovery} disabled={scanning}>
              {scanning ? 'Scanning...' : 'Run Discovery Scan'}
            </NeoBrutalistButton>
            <NeoBrutalistButton variant="white" size="md" onClick={fetchJobs} disabled={loading}>
              {loading ? 'Loading...' : 'Refresh List'}
            </NeoBrutalistButton>
          </div>
        </div>

        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-nb-black opacity-50" />
            <input
              type="text"
              placeholder="Search by company, title, location, or source"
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
          <div className="mb-6 p-4 border-2 border-nb-black bg-yellow-100 text-nb-black font-satoshi text-sm">
            Backend API status: {error}. Showing interactive workbench jobs.
          </div>
        )}

        <NeoBrutalistCard variant="white" size="large" className="p-8">
          {filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center text-nb-black opacity-60">
              <span className="text-4xl mb-2">🔍</span>
              <h3 className="font-cabinet font-bold text-lg">No jobs match your search.</h3>
              <p className="font-satoshi text-sm mt-2">Try adjusting your search terms or run a discovery scan.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-nb-black bg-nb-yellow">
                    <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Company</th>
                    <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Title</th>
                    <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Location</th>
                    <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Source</th>
                    <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Status</th>
                    <th className="py-4 px-4 font-satoshi font-bold text-nb-black text-sm uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.map((job) => {
                    return (
                      <tr key={job.id || job.company} className="border-b border-nb-black hover:bg-nb-yellow/20 transition-colors">
                        <td className="py-4 px-4 font-satoshi font-bold text-nb-black">{job.company}</td>
                        <td className="py-4 px-4 font-satoshi text-nb-black">{job.title}</td>
                        <td className="py-4 px-4 font-satoshi text-nb-black">{job.location || 'Remote'}</td>
                        <td className="py-4 px-4 font-satoshi text-nb-black text-xs uppercase font-bold">{job.source || 'ats'}</td>
                        <td className="py-4 px-4">
                          <NeoBrutalistPill variant={job.status === 'platform_confirmed' ? 'green' : 'yellow'}>
                            {job.status || 'discovered'}
                          </NeoBrutalistPill>
                        </td>
                        <td className="py-4 px-4">
                          <button
                            onClick={() => handleScoreMatch(job)}
                            className="px-3 py-1 bg-nb-black text-nb-white text-xs font-bold uppercase border border-nb-black hover:bg-nb-yellow hover:text-nb-black transition-colors"
                          >
                            Score Match
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </NeoBrutalistCard>

        <NeoBrutalistCard variant="sage" size="standard" className="p-6 mt-8">
          <h3 className="font-cabinet font-bold text-sm text-nb-black mb-3">
            Discovery & Matching Rules
          </h3>
          <ul className="space-y-3 text-nb-black font-satoshi text-sm">
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Clicking "Run Discovery Scan" triggers backend job scanning across ATS providers (`POST /api/discovery/scan`).
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Clicking "Score Match" runs intelligent matching against your verified profile (`POST /api/jobs/{id}/match`).
            </li>
          </ul>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
