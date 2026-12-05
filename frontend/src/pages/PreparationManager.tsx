import React, { useState, useEffect, useCallback } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { api } from '@/services/api'
import ReactMarkdown, { ExtraProps } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { FileText, FileCode, Globe, Folder, AlertTriangle, ExternalLink, ChevronDown } from 'lucide-react'

type TreeNode = {
  name: string
  type: 'directory' | 'file'
  path: string
  size?: number
  mtime?: number
  ext?: string
  children?: TreeNode[]
  expanded?: boolean
}

const FILE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  '.pdf': FileText,
  '.html': Globe,
  '.md': FileText,
  '.json': FileCode,
  '.txt': FileText,
}

function getFileIcon(ext: string): React.ComponentType<{ className?: string }> {
  return FILE_ICONS[ext] || FileText
}

function TreeNodeItem({ node, onSelect, selectedPath, onToggle }: {
  node: TreeNode
  onSelect: (node: TreeNode) => void
  selectedPath: string | null
  onToggle: (node: TreeNode) => void
}) {
  if (node.type === 'directory') {
    const isExpanded = node.expanded ?? false
    const isSelected = selectedPath === node.path
    return (
      <div
        key={node.path}
        className={`flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer border border-transparent transition-colors ${
          isSelected
            ? 'bg-nb-black text-nb-white'
            : 'hover:bg-nb-white hover:text-nb-black'
        }`}
        onClick={() => onToggle(node)}
      >
        <ChevronDown className="text-xs" /> <Folder className="text-xs" /> <span className="font-mono text-xs">{node.name}</span>
      </div>
    )
  }

  const isSelected = selectedPath === node.path
  const Icon = getFileIcon(node.ext ?? '')
  return (
    <div
      key={node.path}
      className={`flex items-center gap-1 pl-6 px-2 py-1.5 rounded-md cursor-pointer border border-transparent transition-colors ${
        isSelected
          ? 'bg-nb-black text-nb-white'
          : 'hover:bg-nb-white hover:text-nb-black'
      }`}
      onClick={() => onSelect(node)}
    >
      <Icon className="text-xs" />
      <span className="font-mono text-xs truncate max-w-[200px]" title={node.name}>
        {node.name}
      </span>
    </div>
  )
}

function FileTree({ tree, onSelect, selectedPath, onToggle }: {
  tree: TreeNode[]
  onSelect: (node: TreeNode) => void
  selectedPath: string | null
  onToggle: (node: TreeNode) => void
}) {
  return (
    <div className="h-full overflow-y-auto border-r border-nb-black bg-nb-white">
      <div className="p-3 border-b border-nb-black bg-nb-gray-f4f45">
        <span className="font-cabinet font-bold text-xs text-nb-black uppercase tracking-tighter">Files</span>
      </div>
      <div className="p-2 space-y-0.5">
        {tree.map((node) => {
          const visibleChildren = (node.type === 'directory' && node.expanded && node.children) || []
          return (
            <div key={node.path}>
              <TreeNodeItem node={node} onSelect={onSelect} selectedPath={selectedPath} onToggle={onToggle} />
              {visibleChildren.map((child) => (
                <TreeNodeItem
                  key={child.path}
                  node={child}
                  onSelect={onSelect}
                  selectedPath={selectedPath}
                  onToggle={onToggle}
                />
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MarkdownRenderer({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeHighlight]}
      components={{
        h1: ({ children, ...props }) => (
          <h2 {...props} className="text-xl font-cabinet font-bold text-nb-black mt-6 mb-3 border-b border-nb-black pb-1">
            {children}
          </h2>
        ),
        h2: ({ children, ...props }) => (
          <h3 {...props} className="text-lg font-cabinet font-bold text-nb-black mt-5 mb-2 border-b border-nb-black/30 pb-0.5">
            {children}
          </h3>
        ),
        h3: ({ children, ...props }) => (
          <h4 {...props} className="text-base font-cabinet font-bold text-nb-black mt-4 mb-1">
            {children}
          </h4>
        ),
        h4: ({ children, ...props }) => (
          <h5 {...props} className="text-sm font-cabinet font-bold text-nb-black mt-3 mb-1">
            {children}
          </h5>
        ),
        p: ({ children, ...props }) => (
          <p {...props} className="text-nb-black mb-3 leading-relaxed">
            {children}
          </p>
        ),
        ul: ({ children, ...props }) => (
          <ul {...props} className="list-disc pl-6 mb-3 space-y-1 text-nb-black">
            {children}
          </ul>
        ),
        ol: ({ children, ...props }) => (
          <ol {...props} className="list-decimal pl-6 mb-3 space-y-1 text-nb-black">
            {children}
          </ol>
        ),
        li: ({ children, ...props }) => (
          <li {...props} className="mb-1 text-nb-black">
            {children}
          </li>
        ),
        blockquote: ({ children, ...props }) => (
          <blockquote {...props} className="border-l-2 border-nb-black pl-4 my-3 italic text-nb-black opacity-80 bg-nb-gray-f4f45 p-3 rounded-r-md">
            {children}
          </blockquote>
        ),
        table: ({ children, ...props }) => (
          <div {...props} className="overflow-x-auto my-3">
            <table className="w-full text-sm text-nb-black border-collapse">
              {children}
            </table>
          </div>
        ),
        th: ({ children, ...props }) => (
          <th {...props} className="border border-nb-black/50 bg-nb-gray-f4f45 px-3 py-2 text-left font-bold text-nb-black">
            {children}
          </th>
        ),
        td: ({ children, ...props }) => (
          <td {...props} className="border border-nb-black/50 px-3 py-2 text-nb-black">
            {children}
          </td>
        ),
        code: ((props: any) => {
          const { children, className, inline } = props
          // Inline code has no language- class; code blocks do
          const isInline = inline ?? !className?.includes('language-')
          if (isInline) {
            return (
              <code className="rounded bg-nb-gray-f4f45 px-1 py-0.5 text-xs font-mono text-nb-black">
                {children}
              </code>
            )
          }

          // Code block
          const lang = className?.match(/language-(?<lang>.+)/)?.[1] ?? 'code'
          return (
            <div className="mb-4 overflow-x-auto rounded border border-nb-black bg-nb-gray-f4f45">
              <div className="flex items-center justify-between border-b border-nb-black/30 bg-nb-black/5 px-3 py-1">
                <span className="text-[10px] font-mono text-nb-black opacity-60 uppercase tracking-wider">
                  {lang}
                </span>
              </div>
              <pre className="p-4 overflow-x-auto text-xs font-mono text-nb-black leading-relaxed m-0">
                {children}
              </pre>
            </div>
          )
        }) as React.ComponentType<JSX.IntrinsicElements['code'] & ExtraProps>,
        a: ({ children, ...props }) => (
          <a {...props} className="text-nb-black underline hover:text-brand-text transition-colors">
            {children}
          </a>
        ),
        hr: () => (
          <hr className="my-4 border-nb-black/30" />
        ),
        strong: ({ children, ...props }) => (
          <strong {...props} className="font-bold text-nb-black">
            {children}
          </strong>
        ),
        em: ({ children, ...props }) => (
          <em {...props} className="italic text-nb-black">
            {children}
          </em>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  )
}

function PreviewPane({ selectedFile }: { selectedFile: TreeNode | null }) {
  const [content, setContent] = useState<string>('')
  const [contentLoading, setContentLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadFile = useCallback(async (path: string) => {
    setContentLoading(true)
    setError(null)
    setContent('')
    try {
      const res = await fetch(`/api/preparation/output?file=${encodeURIComponent(path)}`)
      if (!res.ok) throw new Error(`Failed to load file: ${res.status}`)
      const text = await res.text()
      setContent(text)
    } catch (err: any) {
      setError(err.message || 'Failed to load file')
    } finally {
      setContentLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedFile) {
      loadFile(selectedFile.path)
    }
  }, [selectedFile, loadFile])

  if (!selectedFile) {
    return (
      <NeoBrutalistCard variant="white" size="large" className="h-full p-8 flex flex-col items-center justify-center text-center">
        <div className="text-4xl mb-4"><FileText className="w-8 h-8" /></div>
        <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">Select a file</h3>
        <p className="font-satoshi text-sm text-nb-black opacity-60 max-w-md">
          Click a file in the directory tree on the left to preview its contents.
        </p>
      </NeoBrutalistCard>
    )
  }

  const ext = (selectedFile.ext ?? '').toLowerCase()
  const isMarkdown = ext === '.md'
  const isHtml = ext === '.html'
  const isPdf = ext === '.pdf'
  const isText = ext === '.txt' || ext === '.json'

  if (contentLoading) {
    return (
      <NeoBrutalistCard variant="white" size="large" className="h-full p-8 flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-nb-black"></div>
        <p className="mt-4 font-satoshi text-sm text-nb-black">Loading {selectedFile.name}…</p>
      </NeoBrutalistCard>
    )
  }

  if (error) {
    return (
      <NeoBrutalistCard variant="yellow" size="large" className="h-full p-8 flex flex-col items-center justify-center text-center">
        <div className="text-4xl mb-4"><AlertTriangle className="w-8 h-8" /></div>
        <h3 className="font-cabinet font-bold text-lg text-nb-black mb-2">Failed to load</h3>
        <p className="font-satoshi text-sm text-nb-black opacity-70">{error}</p>
      </NeoBrutalistCard>
    )
  }

  const fileSizeKB = Math.round((selectedFile.size ?? 0) / 1024)
  const mtime = selectedFile.mtime ? new Date(selectedFile.mtime).toLocaleString() : ''

  return (
    <NeoBrutalistCard variant="white" size="large" className="h-full flex flex-col border border-nb-black bg-nb-white">
      {/* Preview header */}
      <div className="p-4 border-b border-nb-black bg-nb-gray-f4f45 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xs">{getFileIcon(ext)}</span>
          <span className="font-mono text-sm font-bold text-nb-black truncate max-w-[250px]" title={selectedFile.name}>
            {selectedFile.name}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-nb-black opacity-70">
          <span>{fileSizeKB} KB</span>
          <span>•</span>
          <span>{mtime}</span>
          <button
            onClick={() => {
              window.open(`/api/preparation/output?file=${encodeURIComponent(selectedFile.path)}`, '_blank')
            }}
            className="flex items-center gap-1 px-2 py-1 rounded border border-nb-black bg-nb-white text-nb-black hover:bg-nb-black hover:text-nb-white transition-colors"
          >
            <ExternalLink className="w-3 h-3" /> Open in new tab
          </button>
        </div>
      </div>

      {/* Preview content — fixed height with internal scrolling */}
      <div className="flex-1 overflow-y-auto p-6 relative min-h-[400px]">
        {isPdf ? (
          <div className="w-full h-full flex items-center justify-center min-h-[400px]">
            <embed
              src={`/api/preparation/output?file=${encodeURIComponent(selectedFile.path)}`}
              type="application/pdf"
              className="w-full h-full min-h-[400px]"
            />
          </div>
        ) : isHtml ? (
          <div className="w-full h-full min-h-[400px]">
            <iframe
              src={`/api/preparation/output?file=${encodeURIComponent(selectedFile.path)}`}
              className="w-full h-full min-h-[400px]"
              sandbox="allow-same-origin"
            />
          </div>
        ) : isMarkdown || isText ? (
          <div className="prose prose-lg max-w-none text-nb-black">
            {isMarkdown ? (
              <MarkdownRenderer content={content} />
            ) : (
              <pre className="font-mono text-xs whitespace-pre-wrap break-all">{content}</pre>
            )}
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center min-h-[400px]">
            <div className="text-4xl mb-4"><FileText className="w-8 h-8" /></div>
            <p className="font-satoshi text-sm text-nb-black opacity-60">
              Preview not available for {ext || 'unknown'} files.
            </p>
            <button
              onClick={() => {
                window.open(`/api/preparation/output?file=${encodeURIComponent(selectedFile.path)}`, '_blank')
              }}
              className="mt-4 px-4 py-2 bg-nb-black text-nb-white font-cabinet font-bold text-xs border-2 border-nb-black hover:bg-nb-yellow hover:text-nb-black transition-colors"
            >
              Download file
            </button>
          </div>
        )}
      </div>
    </NeoBrutalistCard>
  )
}

export default function PreparationManager() {
  const [tree, setTree] = useState<TreeNode[]>([])
  const [selectedFile, setSelectedFile] = useState<TreeNode | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchTree = async () => {
    try {
      const res = await api.get('/preparation/output')
      setTree(res.data.tree || [])
    } catch (err: any) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchTree()
    setLoading(false)
  }, [])

  const handleSelectFile = (node: TreeNode) => {
    if (node.type === 'file') {
      setSelectedFile(node)
    }
  }

  const handleToggleFolder = (node: TreeNode) => {
    setTree((prev) =>
      prev.map((n) => {
        if (n.path === node.path) {
          return { ...n, expanded: !(n.expanded ?? false) }
        }
        if (n.children) {
          return {
            ...n,
            children: n.children.map((c) =>
              c.path === node.path ? { ...c, expanded: !(c.expanded ?? false) } : c
            ),
          }
        }
        return n
      })
    )
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="font-cabinet font-extrabold text-4xl text-nb-black">
              Preparation & Output Files
            </h1>
            <p className="font-satoshi text-sm text-nb-black opacity-80 mt-2 max-w-2xl">
              Browse your generated output artifacts and interview preparation files. Select a file in the directory tree to preview it.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="font-satoshi text-sm text-nb-black">Loading preparation files…</div>
        ) : (
          <div className="flex flex-col h-[calc(100vh-220px)]">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 flex-1 overflow-hidden">
              {/* Left pane: File directory tree */}
              <div className="md:col-span-4 flex flex-col h-full border-r border-nb-black bg-nb-white overflow-hidden">
                <FileTree tree={tree} onSelect={handleSelectFile} selectedPath={selectedFile?.path ?? null} onToggle={handleToggleFolder} />
              </div>

              {/* Right pane: File preview */}
              <div className="md:col-span-8 flex flex-col h-full overflow-hidden">
                <PreviewPane selectedFile={selectedFile} />
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
