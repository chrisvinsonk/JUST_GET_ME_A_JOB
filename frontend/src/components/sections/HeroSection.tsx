import { Link } from 'react-router-dom'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'

export function HeroSection() {
  return (
    <section className="nb-dot-pattern relative py-20 px-4 overflow-hidden">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Left Column */}
        <div className="space-y-6">
          <NeoBrutalistPill variant="white">
            NEW: AI Content Assistant 2.0
          </NeoBrutalistPill>

          <h1 className="font-cabinet font-extrabold text-6xl md:text-8xl text-nb-black tracking-tighter leading-tight">
            <span className="block">Get</span>
            <span className="block text-stroke-black">Matched</span>
            <span className="block">Faster</span>
          </h1>

          <p className="font-satoshi text-lg text-nb-black max-w-md">
            Assisted-execution job application workbench. Prepare, review, and confirm every application
            — nothing is sent without your explicit action.
          </p>

          <div className="flex flex-col sm:flex-row gap-4">
            <Link to="/jobs" className="flex-1 text-center">
              <button className="nb-button-white w-full">
                Explore Jobs
              </button>
            </Link>
          </div>
        </div>

        {/* Right Column - Browser Mockup */}
        <div className="relative">
          <div className="nb-card-yellow-large p-4 relative">
            {/* Browser header */}
            <div className="flex gap-2 mb-4">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <div className="w-3 h-3 rounded-full bg-green-500" />
            </div>

            {/* Dashboard content — no hardcoded metrics. Your real numbers appear
                 once you've run discovery and applications through the pipeline. */}
            <div className="grid grid-cols-2 gap-4">
              <div className="nb-card-sage p-4">
                <h3 className="font-cabinet font-bold text-nb-black text-sm mb-2">Applications</h3>
                <div className="text-2xl font-bold text-nb-black">—</div>
                <div className="font-satoshi text-xs text-nb-black opacity-60 mt-1">your data</div>
              </div>
              <div className="nb-card-yellow p-4">
                <h3 className="font-cabinet font-bold text-nb-black text-sm mb-2">Interviews</h3>
                <div className="text-2xl font-bold text-nb-black">—</div>
                <div className="font-satoshi text-xs text-nb-black opacity-60 mt-1">your data</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
