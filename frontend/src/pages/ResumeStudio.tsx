import { useState, useEffect, useRef, useCallback } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { api } from '@/services/api'

const DRAFT_KEY = 'just-get-me-a-job.cv-draft'
const AUTOSAVE_MS = 600

export default function ResumeStudio() {
  const [content, setContent] = useState<string>('')
  const [exists, setExists] = useState<boolean>(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'conflict' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState<string>('')

  const diskRef = useRef<{ exists: boolean; content: string } | null>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingSaveRef = useRef<{ text: string; keepalive: boolean } | null>(null)
  const runningRef = useRef<boolean>(false)

  // Load cv.md from the API
  const loadCV = useCallback(async () => {
    try {
      const res = await api.get('/cv/')
      setContent(res.data.content || '')
      setExists(res.data.exists || false)
      diskRef.current = { exists: res.data.exists || false, content: res.data.content || '' }
      // Seed draft from disk content
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ content: res.data.content || '', exists: res.data.exists || false }))
      } catch { /* ignore */ }
    } catch (err: any) {
      setErrorMsg('Failed to load cv.md: ' + (err.message || 'unknown error'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCV()
  }, [loadCV])

  // Persist draft to sessionStorage on every change (autosave source of truth)
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, exists }))
    } catch { /* ignore */ }
  }, [content, exists])

  const saveCV = async (text: string, backup: boolean, expected: { exists: boolean; content: string }) => {
    if (runningRef.current) {
      pendingSaveRef.current = { text, keepalive: backup }
      return
    }
    runningRef.current = true
    setSaving(true)
    setSaveStatus('idle')

    try {
      await api.post('/cv/save', { content: text, backup, expected })
      diskRef.current = { exists: true, content: text }
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch (err: any) {
      if (err.response?.status === 409) {
        // Conflict: disk has changed
        const conflict = err.response.data || {}
        diskRef.current = {
          exists: conflict.exists ?? false,
          content: conflict.content ?? '',
        }
        setSaveStatus('conflict')
        setErrorMsg('cv.md has been modified by another tab. Reload to see the latest version, then re-apply your edits.')
      } else {
        setSaveStatus('error')
        setErrorMsg(err.message || 'Save failed')
      }
    } finally {
      runningRef.current = false
      setSaving(false)
      if (pendingSaveRef.current) {
        const next = pendingSaveRef.current
        pendingSaveRef.current = null
        await saveCV(next.text, next.keepalive, diskRef.current! || { exists: false, content: '' })
      }
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value)
    setErrorMsg('')
    setSaveStatus('idle')
  }

  const handleSave = async () => {
    const expected = diskRef.current || { exists: false, content: '' }
    await saveCV(content, true, expected)
  }

  // Autosave draft periodically
  useEffect(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(async () => {
      if (content.trim() && diskRef.current) {
        await saveCV(content, false, diskRef.current)
      }
    }, AUTOSAVE_MS)
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [content])

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-2">
              CV Editor
            </h1>
            <p className="font-satoshi text-sm text-nb-black opacity-80 max-w-2xl">
              Edit {exists ? 'your cv.md' : 'a new cv.md'} — the canonical CV used for tailored resumes and cover letters. Saved atomically to your data folder with conflict detection.
            </p>
            {!exists && (
              <p className="mt-2 text-xs text-nb-black opacity-60">
                No cv.md found yet — saving will create it.
              </p>
            )}
          </div>
          <div className="flex gap-3">
            <NeoBrutalistButton variant="black" size="md" onClick={handleSave} disabled={saving || loading}>
              {saving ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Save cv.md'}
            </NeoBrutalistButton>
            {saveStatus === 'conflict' && (
              <NeoBrutalistButton variant="white" size="md" onClick={loadCV} disabled={saving}>
                Reload from Disk
              </NeoBrutalistButton>
            )}
          </div>
        </div>

        {saveStatus === 'conflict' && (
          <NeoBrutalistCard variant="yellow" size="standard" className="p-6 mb-6">
            <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">Save Conflict</h3>
            <p className="font-satoshi text-sm text-nb-black mb-4">{errorMsg}</p>
            <NeoBrutalistButton variant="black" size="md" onClick={loadCV} disabled={saving}>
              Reload from Disk
            </NeoBrutalistButton>
          </NeoBrutalistCard>
        )}

        {saveStatus === 'error' && (
          <NeoBrutalistCard variant="yellow" size="standard" className="p-6 mb-6">
            <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">Save Error</h3>
            <p className="font-satoshi text-sm text-nb-black">{errorMsg}</p>
          </NeoBrutalistCard>
        )}

        {loading ? (
          <div className="font-satoshi text-sm text-nb-black">Loading cv.md…</div>
        ) : (
          <NeoBrutalistCard variant="white" size="large" className="p-8 mb-8">
            <textarea
              className="w-full h-[600px] p-6 border-2 border-nb-black bg-nb-charcoal text-nb-white font-mono text-sm focus:outline-none leading-relaxed"
              value={content}
              onChange={handleChange}
              placeholder="# Your CV\n\nWrite your CV in markdown here…"
            />
          </NeoBrutalistCard>
        )}

        <NeoBrutalistCard variant="sage" size="standard" className="p-6">
          <h3 className="font-cabinet font-bold text-sm text-nb-black mb-3">
            Preview & Download
          </h3>
          <div className="flex gap-3">
            <NeoBrutalistButton variant="white" size="md" onClick={() => {
              window.open(`/api/cv/download-html`, '_blank')
            }} disabled={loading || !exists}>
              Download HTML
            </NeoBrutalistButton>
            <NeoBrutalistButton variant="white" size="md" onClick={() => {
              window.open(`/api/cv/download-pdf`, '_blank')
            }} disabled={loading || !exists}>
              Download PDF
            </NeoBrutalistButton>
          </div>
          <p className="mt-3 text-xs text-nb-black opacity-60">
            PDF download requires a compiled CV artifact in your data output/ folder.
          </p>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
