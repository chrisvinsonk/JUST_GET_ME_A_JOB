import { useState, useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import {
  startPipeline,
  getPipelineRun,
  getPipelineSummary,
} from '@/services/api'
import {
  Play,
  Briefcase,
  Zap,
  FileText,
  Check,
  Clock,
  RefreshCw,
  Send,
} from 'lucide-react'

type Step = 'input' | 'running' | 'result'

const WORK_MODES = [
  { value: '', label: 'Any' },
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'Onsite' },
]

const SENIORITIES = [
  { value: '', label: 'Any' },
  { value: 'entry', label: 'Entry / Junior' },
  { value: 'mid', label: 'Mid' },
  { value: 'senior', label: 'Senior' },
  { value: 'staff', label: 'Staff / Principal' },
]

const RUNNING_STATS = [
  {
    label: 'Discovered',
    key: 'jobs_discovered',
    icon: <Briefcase className="w-5 h-5" />,
  },
  {
    label: 'Scored',
    key: 'jobs_scored',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    label: 'Tailored',
    key: 'jobs_tailored',
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: 'Applied',
    key: 'jobs_applied',
    icon: <Send className="w-5 h-5" />,
  },
]

const RESULT_STATS = [
  {
    label: 'Jobs discovered',
    key: 'jobs_discovered',
    icon: <Briefcase className="w-5 h-5" />,
  },
  {
    label: 'Jobs scored',
    key: 'jobs_scored',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    label: 'Resumes tailored',
    key: 'jobs_tailored',
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: 'Applications submitted',
    key: 'jobs_applied',
    icon: <Send className="w-5 h-5" />,
  },
]

export default function PipelinePage() {
  const { runId } = useParams<{ runId?: string }>()

  const [step, setStep] = useState<Step>('input')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form state
  const [form, setForm] = useState({
    roles: '',
    locations: '',
    work_mode: '',
    seniority: '',
    min_target: '10',
    score_threshold: '',
    auto_apply: false,
  })

  // Running state
  const [run, setRun] = useState<any>(null)
  const [summary, setSummary] = useState<any>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Parse comma-separated field into array
  const parseList = (v: string) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

  const handleStartPipeline = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await startPipeline({
        roles: parseList(form.roles),
        locations: parseList(form.locations),
        work_mode: form.work_mode || undefined,
        seniority: form.seniority || undefined,
        min_target: parseInt(form.min_target) || 10,
        score_threshold:
          form.score_threshold === ''
            ? undefined
            : parseFloat(form.score_threshold),
        auto_apply: form.auto_apply,
      })
      setRun(res.data)
      setStep('running')
      startPolling(res.data.id)
    } catch (err: any) {
      setError(err.message || 'Failed to start pipeline')
    } finally {
      setLoading(false)
    }
  }

  const startPolling = (id: string) => {
    if (pollRef.current) clearInterval(pollRef.current)
    pollRef.current = setInterval(async () => {
      try {
        const s = await getPipelineSummary(id)
        setSummary(s.data)
        if (s.data.status === 'completed' || s.data.status === 'failed') {
          if (pollRef.current) {
            clearInterval(pollRef.current)
            pollRef.current = null
          }
          if (s.data.status === 'completed') {
            loadRun(id)
          } else {
            setStep('input')
            setError('Pipeline run failed')
          }
        }
      } catch {
        // ignore poll errors, keep trying
      }
    }, 2000)
  }

  const loadRun = async (id: string) => {
    try {
      const r = await getPipelineRun(id)
      setRun(r.data)
      setStep('result')
    } catch (err: any) {
      setError(err.message || 'Failed to load results')
    }
  }

  useEffect(() => {
    // If a runId is in the URL, load that run
    if (runId) {
      loadRun(runId)
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [runId])

  const handleNewRun = () => {
    setStep('input')
    setRun(null)
    setSummary(null)
    setError(null)
  }

  const results = run?.results?.jobs || []
  const summaryData = run?.results?.summary || summary

  const pct = summary?.progress_pct ?? (step === 'result' ? 100 : 0)

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-4 py-8">
        {step === 'input' ? (
          <div>
            <Link to="/" className="inline-flex items-center gap-1 text-nb-black font-satoshi text-sm mb-6 underline decoration-2 underline-offset-4">
              ← Back to home
            </Link>

            <h1 className="font-cabinet font-extrabold text-nb-black text-4xl md:text-5xl mb-2">
              Application pipeline
            </h1>
            <p className="font-satoshi text-nb-black text-lg mb-10 opacity-90">
              Set your targeting parameters, press go, and the pipeline searches,
              scores, tailors your resume, and applies — up to your minimum target.
            </p>

            <NeoBrutalistCard variant="white" size="large" className="p-8 shadow-[6px_6px_0px_0px_#000]">
              <h2 className="font-cabinet font-bold text-nb-black text-lg mb-6">
                Targeting parameters
              </h2>
              <form onSubmit={handleStartPipeline} className="space-y-6">
                {/* Roles */}
                <div className="space-y-2">
                  <label className="text-nb-black text-sm font-bold">
                    Target roles (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="software engineer, backend engineer, platform engineer"
                    value={form.roles}
                    onChange={(e) => setForm({ ...form, roles: e.target.value })}
                    className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                  />
                  <p className="font-satoshi text-xs text-nb-black opacity-70">
                    e.g. software engineer, backend engineer, forward deployed engineer
                  </p>
                </div>

                {/* Locations */}
                <div className="space-y-2">
                  <label className="text-nb-black text-sm font-bold">
                    Locations (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="Mumbai, remote, Bengaluru"
                    value={form.locations}
                    onChange={(e) => setForm({ ...form, locations: e.target.value })}
                    className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                  />
                  <p className="font-satoshi text-xs text-nb-black opacity-70">
                    Leave empty to search all locations.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Work mode */}
                  <div className="space-y-2">
                    <label className="text-nb-black text-sm font-bold">Work mode</label>
                    <select
                      value={form.work_mode}
                      onChange={(e) =>
                        setForm({ ...form, work_mode: e.target.value })
                      }
                      className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                    >
                      {WORK_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Seniority */}
                  <div className="space-y-2">
                    <label className="text-nb-black text-sm font-bold">Seniority</label>
                    <select
                      value={form.seniority}
                      onChange={(e) =>
                        setForm({ ...form, seniority: e.target.value })
                      }
                      className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                    >
                      {SENIORITIES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Min target */}
                  <div className="space-y-2">
                    <label className="text-nb-black text-sm font-bold">
                      Minimum applications
                    </label>
                    <input
                      type="number"
                      value={form.min_target}
                      onChange={(e) =>
                        setForm({ ...form, min_target: e.target.value })
                      }
                      min="1"
                      className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                    />
                    <p className="font-satoshi text-xs text-nb-black opacity-70">
                      The pipeline aims for at least this many applications.
                    </p>
                  </div>

                  {/* Score threshold */}
                  <div className="space-y-2">
                    <label className="text-nb-black text-sm font-bold">
                      Min match score (0–100)
                    </label>
                    <input
                      type="number"
                      value={form.score_threshold}
                      onChange={(e) =>
                        setForm({ ...form, score_threshold: e.target.value })
                      }
                      min="0"
                      max="100"
                      className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                    />
                    <p className="font-satoshi text-xs text-nb-black opacity-70">
                      Leave empty for no threshold.
                    </p>
                  </div>
                </div>

                {/* Auto-apply toggle */}
                <div className="space-y-2 pt-4 border-t-2 border-nb-black">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={form.auto_apply}
                      onChange={(e) =>
                        setForm({ ...form, auto_apply: e.target.checked })
                      }
                      className="w-5 h-5 rounded border-2 border-nb-black bg-nb-white text-nb-black accent-nb-black"
                    />
                    <label className="text-nb-black text-sm font-bold cursor-pointer">
                      Auto-apply (submit each application automatically)
                    </label>
                  </div>
                  <p className="font-satoshi text-xs text-nb-black opacity-70 max-w-md">
                    When on, the pipeline submits each prepared application up to
                    your target. When off, everything is prepared and left for your
                    review before you submit.
                  </p>
                </div>

                <NeoBrutalistButton
                  variant="black"
                  size="lg"
                  className="w-full"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-5 h-5" /> Starting pipeline…
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5 fill-current" /> Press go — run pipeline
                    </>
                  )}
                </NeoBrutalistButton>
              </form>
            </NeoBrutalistCard>

            {error && (
              <NeoBrutalistCard variant="sage" size="standard" className="p-4 mt-6">
                <p className="text-nb-red-500 text-sm font-bold">{error}</p>
              </NeoBrutalistCard>
            )}
          </div>
        ) : step === 'running' ? (
          <div>
            <Link
              to="/pipeline"
              onClick={(e) => {
                e.preventDefault()
                handleNewRun()
              }}
              className="inline-flex items-center gap-1 text-nb-black font-satoshi text-sm mb-6 underline decoration-2 underline-offset-4"
            >
              ← New pipeline
            </Link>

            <h1 className="font-cabinet font-extrabold text-nb-black text-4xl mb-2">
              Pipeline running
            </h1>
            <p className="font-satoshi text-nb-black text-lg mb-10 opacity-90">
              The pipeline is searching, scoring, tailoring, and applying. This may
              take a minute.
            </p>

            {/* Progress banner */}
            <NeoBrutalistCard variant="yellow" size="large" className="p-8 mb-8 shadow-[6px_6px_0px_0px_#000]">
              <div className="flex items-center justify-between mb-4">
                <span className="font-cabinet font-bold text-nb-black text-lg">
                  Progress
                </span>
                <span className="font-cabinet font-bold text-nb-black text-xl">
                  {pct}%
                </span>
              </div>
              <div className="w-full bg-nb-white border-2 border-nb-black h-4 mb-4 rounded-sm overflow-hidden shadow-[2px_2px_0px_0px_#000]">
                <div
                  className="bg-nb-black h-full"
                  style={{ width: `${Math.min(pct, 100)}%` }}
                ></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center">
                {RUNNING_STATS.map((stat, i) => (
                  <div key={i} className="space-y-1">
                    <div className="font-cabinet font-bold text-2xl text-nb-black">
                      {summaryData?.[stat.key] ?? 0}
                    </div>
                    <div className="flex items-center gap-1">
                      {stat.icon}
                      <span className="font-satoshi text-xs text-nb-black opacity-80 uppercase tracking-tighter">
                        {stat.label}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 font-satoshi text-sm text-nb-black opacity-80">
                Target: {summaryData?.min_target ?? form.min_target} applications
              </p>
            </NeoBrutalistCard>

            <NeoBrutalistCard variant="white" size="standard" className="p-8 shadow-[4px_4px_0px_0px_#000]">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-cabinet font-bold text-nb-black text-lg">
                  Status
                </h2>
                <NeoBrutalistPill variant="sage">
                  {run?.status ?? 'running'}
                </NeoBrutalistPill>
              </div>
              <p className="font-satoshi text-nb-black text-sm opacity-80">
                Run ID:{' '}
                <span className="font-mono text-sm">{run?.id}</span>
              </p>
            </NeoBrutalistCard>
          </div>
        ) : (
          // step === 'result'
          <div>
            <Link
              to="/pipeline"
              onClick={(e) => {
                e.preventDefault()
                handleNewRun()
              }}
              className="inline-flex items-center gap-1 text-nb-black font-satoshi text-sm mb-6 underline decoration-2 underline-offset-4"
            >
              ← New pipeline
            </Link>

            <h1 className="font-cabinet font-extrabold text-nb-black text-4xl mb-2">
              Pipeline complete
            </h1>
            <p className="font-satoshi text-nb-black text-lg mb-10 opacity-90">
              Here is exactly how far the pipeline got.
            </p>

            {/* Summary banner */}
            <NeoBrutalistCard variant="yellow" size="large" className="p-10 mb-10 shadow-[8px_8px_0px_0px_#000]">
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-cabinet font-bold text-nb-black text-lg">
                    This much has been done
                  </span>
                  <NeoBrutalistPill variant="sage">
                    {run?.status === 'completed' ? 'Complete' : run?.status}
                  </NeoBrutalistPill>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {RESULT_STATS.map((stat, i) => (
                    <div
                      key={i}
                      className="p-4 bg-nb-white border-2 border-nb-black shadow-[3px_3px_0px_0px_#000] text-center"
                    >
                      <div className="font-cabinet font-bold text-3xl text-nb-black mb-1">
                        {summaryData?.[stat.key] ?? 0}
                      </div>
                      <div className="font-satoshi text-xs text-nb-black opacity-80 uppercase tracking-tighter">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-6 font-satoshi text-sm text-nb-black opacity-80">
                  Minimum target:{' '}
                  <span className="font-bold font-cabinet text-nb-black">
                    {summaryData?.min_target ?? form.min_target}
                  </span>{' '}
                  applications ·{' '}
                  <span className="font-bold font-cabinet text-nb-black">
                    {summaryData?.auto_apply ? 'Auto-apply on' : 'Auto-apply off'}
                  </span>
                </p>
              </div>
            </NeoBrutalistCard>

            {results.length > 0 ? (
              <div>
                <h2 className="font-cabinet font-bold text-nb-black text-xl mb-4">
                  Job results
                </h2>
                <div className="space-y-3">
                  {results.map((job: any, i: number) => (
                    <NeoBrutalistCard
                      key={i}
                      variant="white"
                      size="standard"
                      className="p-6 shadow-[4px_4px_0px_0px_#000]"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="font-cabinet font-bold text-nb-black text-lg">
                            {job.title}
                          </div>
                          <div className="font-satoshi text-sm text-nb-black opacity-80">
                            {job.company}{job.location ? ` · ${job.location}` : ''}
                          </div>
                        </div>
                        <NeoBrutalistPill variant={job.score_band === 'high' ? 'sage' : job.score_band === 'medium' ? 'white' : 'yellow'}>
                          {job.score?.toFixed?.(0) ?? '—'}{' /100'}
                        </NeoBrutalistPill>
                      </div>
                      <div className="flex items-center gap-4 mb-2 text-sm font-satoshi text-nb-black opacity-80">
                        <span>
                          <Check className="w-3 h-3 mr-1 fill-current" />
                          {job.tailored ? 'Resume tailored' : 'No resume'}
                        </span>
                        <span>
                          {job.applied ? (
                            <>
                              <Send className="w-3 h-3 mr-1 fill-current" />
                              Applied
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 mr-1 fill-current" />
                              Prepared
                            </>
                          )}
                        </span>
                      </div>
                      {job.application_url && (
                        <a
                          href={job.application_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-nb-black text-sm font-bold underline hover:decoration-4"
                        >
                          Open application page
                        </a>
                      )}
                      {job.error && (
                        <p className="mt-2 text-nb-red-500 text-sm font-bold">
                          {job.error}
                        </p>
                      )}
                    </NeoBrutalistCard>
                  ))}
                </div>
              </div>
            ) : (
              <NeoBrutalistCard variant="sage" size="standard" className="p-10 text-center">
                <div className="text-4xl mb-2">📭</div>
                <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">
                  No jobs matched your filters
                </h3>
                <p className="font-satoshi text-sm text-nb-black opacity-80">
                  Try broadening your roles, locations, or lowering the score
                  threshold, then run the pipeline again.
                </p>
              </NeoBrutalistCard>
            )}
          </div>
        )}
      </div>
    </Layout>
  )
}
