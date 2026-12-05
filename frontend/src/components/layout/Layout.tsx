import { PropsWithChildren } from 'react'
import { Navigation } from './Navigation'

export function Layout({ children }: PropsWithChildren<{ className?: string }>) {
  return (
    <div className="min-h-screen bg-nb-yellow relative overflow-x-hidden">
      {/* Dot pattern overlay on yellow backgrounds */}
      <div className="nb-dot-pattern absolute inset-0 opacity-10 pointer-events-none" />

      <Navigation />
      <main className="pt-20">{children}</main>
    </div>
  )
}