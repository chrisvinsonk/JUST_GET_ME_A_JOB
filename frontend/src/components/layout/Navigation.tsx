import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronUp, ChevronDown, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'

const navMenus = [
  {
    title: 'Manage',
    items: [
      { path: '/jobs', label: 'Job Explorer' },
      { path: '/pipeline', label: 'Pipeline' },
      { path: '/resume', label: 'Resume Studio' },
      { path: '/review', label: 'Review Queue' },
      { path: '/tracker', label: 'Application Tracker' },
      { path: '/followups', label: 'Follow-Up Center' },
      { path: '/outreach', label: 'Outreach Studio' },
    ],
  },
  {
    title: 'Portals',
    items: [
      { path: '/portals', label: 'Portals Manager' },
      { path: '/campaign', label: 'Campaign' },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { path: '/analytics', label: 'Weekly Analytics' },
    ],
  },
  {
    title: 'Files',
    items: [
      { path: '/profile', label: 'CV / Profile' },
      { path: '/documents', label: 'Documents' },
      { path: '/preparation', label: 'Interview Prep' },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { path: '/analytics', label: 'Weekly Analytics' },
    ],
  },
  {
    title: 'Settings',
    path: '/config',
  },
]

export function Navigation() {
  const location = useLocation()
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const navRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Close dropdown on route change
  useEffect(() => {
    setOpenDropdown(null)
  }, [location.pathname])

  return (
    <nav className="nb-navbar fixed top-0 left-0 right-0 z-50 bg-nb-yellow border-b-2 border-nb-black" ref={navRef}>
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <img src="/logo.svg" alt="just get me a job" className="h-6 w-auto block" />
            <span className="font-cabinet font-bold text-nb-black text-lg tracking-tighter">
              just get me a job
            </span>
          </Link>

          {/* Grouped Dropdown Menus (Always active on header) */}
          <div className="flex items-center gap-3">
            {navMenus.map((menu) => {
              // Direct link (single item, no dropdown)
              if (menu.path) {
                const isActive = location.pathname === menu.path
                return (
                  <Link
                    key={menu.path}
                    to={menu.path}
                    className={cn(
                      "px-3 py-2 bg-nb-white border-2 border-nb-black font-cabinet font-bold text-xs uppercase tracking-tight flex items-center gap-1 shadow-[2px_2px_0px_0px_#000] hover:bg-nb-yellow transition-colors",
                      isActive && "bg-nb-yellow underline decoration-2 underline-offset-4"
                    )}
                  >
                    {menu.title}
                  </Link>
                )
              }

              // Dropdown menu
              const isOpen = openDropdown === menu.title
              const items = menu.items || []
              const isChildActive = items.some(item => location.pathname === item.path)

              return (
                <div key={menu.title} className="relative">
                  <button
                    onClick={() => setOpenDropdown(isOpen ? null : menu.title)}
                    className={cn(
                      "px-3 py-2 bg-nb-white border-2 border-nb-black font-cabinet font-bold text-xs uppercase tracking-tight flex items-center gap-1 shadow-[2px_2px_0px_0px_#000] hover:bg-nb-yellow transition-colors",
                      isChildActive && "bg-nb-yellow underline decoration-2 underline-offset-4"
                    )}
                  >
                    <span>{menu.title}</span>
                    <span className="text-[10px]">
                      {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 mt-2 w-52 bg-nb-white border-2 border-nb-black shadow-[6px_6px_0px_0px_#000] flex flex-col z-50 py-1">
                      <div className="px-3 py-1 bg-nb-yellow border-b border-nb-black font-cabinet font-extrabold text-[10px] uppercase tracking-wider text-nb-black">
                        {menu.title} Modules
                      </div>
                      {items.map((item) => (
                        <Link
                          key={item.path + item.label}
                          to={item.path}
                          className={cn(
                            'px-4 py-2.5 text-nb-black font-bold font-satoshi text-xs tracking-tighter border-b border-nb-black/10 last:border-b-0 hover:bg-nb-yellow transition-colors flex items-center justify-between',
                            location.pathname === item.path && 'bg-nb-yellow underline decoration-2'
                          )}
                        >
                          <span>{item.label}</span>
                          {location.pathname === item.path && <Circle className="w-2 h-2" fill="currentColor" />}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Right: home */}
          <div className="flex items-center gap-2 shrink-0 ml-4">
            <Link to="/" className="nb-button nb-button-black px-3 py-1.5 text-xs font-bold font-satoshi uppercase tracking-tighter">
              Home
            </Link>
          </div>
        </div>
      </div>
    </nav>
  )
}
