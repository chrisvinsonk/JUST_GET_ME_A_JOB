import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { api } from '@/services/api'

export default function CandidateProfile() {
  const [cvContent, setCvContent] = useState<string>('')
  const [previewHtml, setPreviewHtml] = useState<string>('')
  const [saving, setSaving] = useState(false)
  const [building, setBuilding] = useState(false)
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor')

  const fetchCvAndPreview = async () => {
    try {
      const res = await api.get('/cv/')
      setCvContent(res.data.content)
      // Auto-build preview
      const prevRes = await api.post('/cv/build-preview')
      setPreviewHtml(prevRes.data.html || '<p>Build completed.</p>')
    } catch (err: any) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchCvAndPreview()
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)
      await api.post('/cv/save', { content: cvContent })
      // Auto-refresh preview on save
      const prevRes = await api.post('/cv/build-preview')
      setPreviewHtml(prevRes.data.html || '<p>Build completed.</p>')
      alert('cv.md saved and preview updated successfully!')
    } catch (err: any) {
      alert('Failed to save cv.md: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleTabChange = async (tab: 'editor' | 'preview') => {
    setActiveTab(tab)
    if (tab === 'preview') {
      try {
        setBuilding(true)
        await api.post('/cv/save', { content: cvContent })
        const res = await api.post('/cv/build-preview')
        setPreviewHtml(res.data.html || '<p>Build completed.</p>')
      } catch (err: any) {
        console.error(err)
      } finally {
        setBuilding(false)
      }
    }
  }

  const handleDownloadHtml = () => {
    window.open('http://127.0.0.1:9090/api/cv/download-html', '_blank')
  }

  const handleDownloadPdf = () => {
    window.open('http://127.0.0.1:9090/api/cv/download-pdf', '_blank')
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              CV Studio & Master Profile (`cv.md`)
            </h1>
            <p className="font-satoshi text-sm text-nb-black opacity-80 mt-2 max-w-2xl">
              Maintain your master CV in markdown format. The application customizes this for each job description before applying.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <NeoBrutalistButton variant="white" size="sm" onClick={handleDownloadHtml}>
              Download HTML
            </NeoBrutalistButton>
            <NeoBrutalistButton variant="white" size="sm" onClick={handleDownloadPdf}>
              Download PDF
            </NeoBrutalistButton>
            <NeoBrutalistButton variant="black" size="md" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save cv.md'}
            </NeoBrutalistButton>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b-2 border-nb-black pb-4">
          <button
            onClick={() => handleTabChange('editor')}
            className={`px-4 py-2 font-cabinet font-bold text-sm uppercase tracking-tight border-2 border-nb-black ${activeTab === 'editor' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
          >
            Markdown Editor (`cv.md`)
          </button>
          <button
            onClick={() => handleTabChange('preview')}
            className={`px-4 py-2 font-cabinet font-bold text-sm uppercase tracking-tight border-2 border-nb-black ${activeTab === 'preview' ? 'bg-nb-black text-nb-white' : 'bg-nb-white text-nb-black'}`}
          >
            {building ? 'Building Preview...' : 'Live HTML Rendered Preview'}
          </button>
        </div>

        {activeTab === 'editor' ? (
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <div className="flex justify-between items-center mb-4">
              <span className="font-mono text-xs uppercase font-bold text-nb-black">Master CV Markdown Source</span>
              <span className="font-satoshi text-xs opacity-70">Saved locally at root (`cv.md`)</span>
            </div>
            <textarea
              className="w-full h-[600px] p-6 border-2 border-nb-black bg-nb-charcoal text-nb-white font-mono text-xs focus:outline-none leading-relaxed"
              value={cvContent}
              onChange={(e) => setCvContent(e.target.value)}
            />
          </NeoBrutalistCard>
        ) : (
          <NeoBrutalistCard variant="white" size="large" className="p-8">
            <div className="flex justify-between items-center mb-4">
              <span className="font-mono text-xs uppercase font-bold text-nb-black">Rendered HTML Preview</span>
            </div>
            <div className="w-full h-[600px] p-6 border-2 border-nb-black bg-nb-white overflow-y-auto">
              {building ? (
                <div className="text-center py-20 font-satoshi text-sm opacity-60">
                  Building live preview...
                </div>
              ) : previewHtml ? (
                <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
              ) : (
                <div className="text-center py-20 font-satoshi text-sm opacity-60">
                  No preview generated yet.
                </div>
              )}
            </div>
          </NeoBrutalistCard>
        )}
      </div>
    </Layout>
  )
}
