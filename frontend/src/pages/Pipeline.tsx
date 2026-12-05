import { useState } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import {
  runPipeline,
  confirmApplication,
} from '@/services/api'

export default function Pipeline() {
  const [step, setStep] = useState<'input' | 'result'>('input')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)

  // Job input form state
  const [form, setForm] = useState({
    url: '',
    title: '',
    company: '',
    location: '',
    description: '',
  })

  const handleInputChange = (key: string, value: string) => {
    setForm({ ...form, [key]: value })
  }

  const handleRunPipeline = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await runPipeline({
        url: form.url || undefined,
        title: form.title || undefined,
        company: form.company || undefined,
        location: form.location || undefined,
        description: form.description || undefined,
      })
      setResult(res.data)
      setStep('result')
    } catch (err: any) {
      setError(err.message || 'Pipeline failed')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmApplication = async () => {
    if (!result?.application?.id) return
    try {
      await confirmApplication(result.application.id, {
        confirmed: true,
        notes: 'Confirmed via Pipeline',
      })
      alert('Application confirmed! You can now submit via the Apply Now link.')
    } catch (err: any) {
      setError(err.message || 'Failed to confirm application')
    }
  }

  const handleNewPipeline = () => {
    setStep('input')
    setResult(null)
    setError(null)
    setForm({ url: '', title: '', company: '', location: '', description: '' })
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        {step === 'input' ? (
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-6">
              Pipeline
            </h1>
            <p className="text-nb-black mb-6">
              Automated end-to-end flow: Score → Resume → Evaluate → Apply
            </p>

            <NeoBrutalistCard variant="white" size="large" className="p-8">
              <h2 className="font-cabinet font-bold text-nb-black text-lg mb-4">
                Job Details
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleRunPipeline()
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <label className="text-nb-black text-sm font-bold">
                    Job URL (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="https://example.com/job/123"
                    value={form.url}
                    onChange={(e) => handleInputChange('url', e.target.value)}
                    className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-nb-black text-sm font-bold">Title</label>
                    <input
                      type="text"
                      placeholder="AI Engineer"
                      value={form.title}
                      onChange={(e) => handleInputChange('title', e.target.value)}
                      className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-nb-black text-sm font-bold">Company</label>
                    <input
                      type="text"
                      placeholder="Abbott"
                      value={form.company}
                      onChange={(e) => handleInputChange('company', e.target.value)}
                      className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-nb-black text-sm font-bold">Location</label>
                  <input
                    type="text"
                    placeholder="Mumbai, India"
                    value={form.location}
                    onChange={(e) => handleInputChange('location', e.target.value)}
                    className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-nb-black text-sm font-bold">Job Description</label>
                  <textarea
                    placeholder="Paste the full job description here..."
                    value={form.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    rows={6}
                    className="w-full rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold"
                  />
                </div>
                <NeoBrutalistButton
                  variant="black"
                  size="md"
                  className="w-full"
                  disabled={loading}
                >
                  {loading ? 'Running Pipeline...' : 'Run Pipeline'}
                </NeoBrutalistButton>
              </form>
            </NeoBrutalistCard>

            {error && (
              <NeoBrutalistCard variant="sage" size="standard" className="p-4 mt-4">
                <p className="text-nb-red-500 text-sm font-bold">{error}</p>
              </NeoBrutalistCard>
            )}
          </div>
        ) : (
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-6">
              Pipeline Results
            </h1>

            <NeoBrutalistButton
              variant="white"
              size="sm"
              onClick={handleNewPipeline}
              className="mb-6"
            >
              ← New Pipeline
            </NeoBrutalistButton>

            {/* Job Info */}
            <NeoBrutalistCard variant="white" size="large" className="p-6 mb-6">
              <h2 className="font-cabinet font-bold text-nb-black text-lg mb-2">
                {result.job.title}
              </h2>
              <p className="text-nb-black text-sm mb-2">
                <strong>Company:</strong> {result.job.company}
              </p>
              <p className="text-nb-black text-sm mb-2">
                <strong>Location:</strong> {result.job.location}
              </p>
              <p className="text-nb-black text-sm mb-2">
                <strong>URL:</strong>{' '}
                {result.job.canonical_url || 'Manual entry'}
              </p>
            </NeoBrutalistCard>

            {/* Score */}
            <NeoBrutalistCard variant="yellow" size="large" className="p-6 mb-6">
              <h2 className="font-cabinet font-bold text-nb-black text-lg mb-2">
                Match Score
              </h2>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="font-cabinet font-bold text-5xl text-nb-black">
                  {result.score.score_100}
                </span>
                <span className="text-nb-black text-xl">/100</span>
              </div>
              <p className="text-nb-black text-sm mb-2">
                <strong>Verdict:</strong> {result.score.verdict.toUpperCase()}
              </p>
              <p className="text-nb-black text-sm mb-2">
                <strong>Band:</strong> {result.score.band}
              </p>
              <p className="text-nb-black text-sm">
                <strong>Rationale:</strong> {result.score.rationale}
              </p>
              {result.score.hard_flags && result.score.hard_flags.length > 0 && (
                <div className="mt-2">
                  <p className="text-nb-black text-sm font-bold mb-1">
                    Hard Flags:
                  </p>
                  {result.score.hard_flags.map((flag: string, i: number) => (
                    <NeoBrutalistPill
                      key={i}
                      variant="sage"
                    >
                      {flag}
                    </NeoBrutalistPill>
                  ))}
                </div>
              )}
            </NeoBrutalistCard>

            {/* Evaluation */}
            {result.evaluation && (
              <NeoBrutalistCard variant="white" size="large" className="p-6 mb-6">
                <h2 className="font-cabinet font-bold text-nb-black text-lg mb-2">
                  Resume Evaluation
                </h2>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="font-cabinet font-bold text-3xl text-nb-black">
                    {result.evaluation.overall_score}
                  </span>
                  <span className="text-nb-black text-lg">/{result.evaluation.max_score}</span>
                </div>
                <p className="text-nb-black text-sm mb-2">
                  <strong>Role:</strong> {result.evaluation.role_name}
                </p>
                <p className="text-nb-black text-sm mb-2">
                  <strong>Strengths:</strong> {result.evaluation.key_strengths.join(', ')}
                </p>
                <p className="text-nb-black text-sm">
                  <strong>Improvements:</strong>{' '}
                  {result.evaluation.areas_for_improvement.join(', ')}
                </p>
              </NeoBrutalistCard>
            )}

            {/* Resume Artifact */}
            {result.resume_artifact && (
              <NeoBrutalistCard variant="white" size="large" className="p-6 mb-6">
                <h2 className="font-cabinet font-bold text-nb-black text-lg mb-2">
                  Tailored Resume PDF
                </h2>
                <p className="text-nb-black text-sm mb-2">
                  <strong>Format:</strong> {result.resume_artifact.file_type.toUpperCase()}
                </p>
                <p className="text-nb-black text-sm mb-2">
                  <strong>Status:</strong> Generated and ready
                </p>
                <a
                  href={result.resume_artifact.file_path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-nb-black text-sm font-bold underline"
                >
                  Open PDF
                </a>
              </NeoBrutalistCard>
            )}

            {/* Application Confirmation */}
            <NeoBrutalistCard variant="white" size="large" className="p-6 mb-6">
              <h2 className="font-cabinet font-bold text-nb-black text-lg mb-2">
                Application
              </h2>
              <p className="text-nb-black text-sm mb-2">
                <strong>Status:</strong>
                <NeoBrutalistPill variant="yellow">
                  {result.application.status}
                </NeoBrutalistPill>
              </p>
              <p className="text-nb-black text-sm mb-4">
                The tailored CV PDF has been generated. You can now submit your
                application via the employer's website.
              </p>
              <NeoBrutalistButton
                variant="black"
                size="md"
                onClick={handleConfirmApplication}
                className="w-full"
              >
                Confirm Application
              </NeoBrutalistButton>
              <p className="text-nb-black text-sm mt-2">
                <em>Stopping before Submit/Send/Apply — you make the final call.</em>
              </p>
            </NeoBrutalistCard>

            {error && (
              <NeoBrutalistCard variant="sage" size="standard" className="p-4 mt-4">
                <p className="text-nb-red-500 text-sm font-bold">{error}</p>
              </NeoBrutalistCard>
            )}
          </div>
        )}
      </div>
    </Layout>
  )
}
