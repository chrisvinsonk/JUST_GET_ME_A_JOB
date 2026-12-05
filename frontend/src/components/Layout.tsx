import { Link, useLocation } from 'react-router-dom'
import { Target, Megaphone, Briefcase, ClipboardList, FileText, Mail, BarChart3, Clock, TrendingUp, User, Settings } from 'lucide-react'

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  '🎯': Target,
  '📣': Megaphone,
  '💼': Briefcase,
  '📋': ClipboardList,
  '📄': FileText,
  '✉️': Mail,
  '📊': BarChart3,
  '⏰': Clock,
  '📈': TrendingUp,
  '👤': User,
  '⚙️': Settings,
}

const navItems = [
  { path: '/', label: 'Command Center', icon: '🎯' },
  { path: '/campaign', label: 'Campaign', icon: '📣' },
  { path: '/jobs', label: 'Job Explorer', icon: '💼' },
  { path: '/review', label: 'Review Queue', icon: '📋' },
  { path: '/resume', label: 'Resume Studio', icon: '📄' },
  { path: '/outreach', label: 'Outreach Studio', icon: '✉️' },
  { path: '/tracker', label: 'Application Tracker', icon: '📊' },
  { path: '/followups', label: 'Follow-Up Center', icon: '⏰' },
  { path: '/analytics', label: 'Weekly Analytics', icon: '📈' },
  { path: '/profile', label: 'Candidate Profile', icon: '👤' },
  { path: '/settings', label: 'Settings', icon: '⚙️' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  return (
    <div className="flex h-screen">
      <aside className="w-64 bg-slate-900 text-white p-4">
        <div className="mb-8">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Target className="w-5 h-5" /> just get me a job
          </h1>
          <p className="text-xs text-slate-400 mt-2">Assisted-execution workbench</p>
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = ICON_MAP[item.icon]
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  location.pathname === item.path
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </aside>
      <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
        {children}
      </main>
    </div>
  )
}
