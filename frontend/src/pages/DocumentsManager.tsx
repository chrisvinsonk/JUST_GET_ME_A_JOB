import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'
import { FileText } from 'lucide-react'
import { api } from '@/services/api'

export default function DocumentsManager() {
  const [documents, setDocuments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    api.get('/documents/list')
      .then(res => {
        setDocuments(res.data.documents || [])
        setError(null)
      })
      .catch(err => setError(err.message || 'Failed to load documents'))
      .finally(() => setLoading(false))
  }, [])

  const handleOpenPdf = (id: string) => {
    window.open(`/api/documents/open-pdf?id=${encodeURIComponent(id)}`, '_blank')
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-2">
          Documents
        </h1>
        <p className="font-satoshi text-sm text-nb-black opacity-80 mb-8 max-w-2xl">
          Browse your generated CVs and cover letters backed by <code className="bg-nb-white px-1 border border-nb-black">pdf-index.tsv</code>.
        </p>

        <div className="mb-6">
          <input
            type="text"
            placeholder="Search documents…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full max-w-md rounded-md border-2 border-nb-black bg-nb-white px-4 py-2 text-sm font-bold focus:border-nb-black/50 outline-none"
          />
        </div>

        {error && (
          <div className="p-4 border-2 border-nb-black bg-red-100 text-red-900 font-satoshi text-sm mb-6">
            Error loading documents: {error}
          </div>
        )}

        {loading ? (
          <div className="font-satoshi text-sm text-nb-black">Loading generated documents index…</div>
        ) : documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 rounded-full bg-surface-hover p-3 text-muted">
              <FileText className="w-4 h-4 text-nb-black" />
            </div>
            <h2 className="text-lg font-medium text-foreground">No documents found</h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              Generate tailored CVs and cover letters to see them here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {documents
              .filter((doc) => {
                if (!searchQuery) return true
                const q = searchQuery.toLowerCase()
                return (doc.title || '').toLowerCase().includes(q)
                  || (doc.filename || '').toLowerCase().includes(q)
                  || (doc.kind || '').toLowerCase().includes(q)
                  || (doc.format || '').toLowerCase().includes(q)
              })
              .map((doc, idx) => (
              <NeoBrutalistCard key={idx} variant="white" size="standard" className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="font-cabinet font-bold text-lg text-nb-black">
                    {doc.title || 'Document'}
                  </div>
                  <div className="font-mono text-xs text-nb-black opacity-70 mt-1">
                    {doc.filename}
                  </div>
                  <div className="flex items-center gap-3 mt-3">
                    <NeoBrutalistPill variant="yellow">{doc.kind || 'cv'}</NeoBrutalistPill>
                    {doc.date && (
                      <span className="font-satoshi text-xs font-bold">{doc.date}</span>
                    )}
                    {doc.format && (
                      <span className="font-mono text-xs uppercase px-2 py-0.5 border border-nb-black bg-nb-sage">{doc.format}</span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleOpenPdf(doc.id)}
                  className="px-4 py-2 bg-nb-black text-nb-white font-cabinet font-bold text-xs uppercase border-2 border-nb-black shadow-[2px_2px_0px_0px_#000] hover:bg-nb-yellow hover:text-nb-black transition-colors"
                >
                  Open PDF
                </button>
              </NeoBrutalistCard>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
