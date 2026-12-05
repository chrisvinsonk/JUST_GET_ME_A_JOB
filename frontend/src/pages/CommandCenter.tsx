import { Link } from 'react-router-dom'
import { HeroSection } from '@/components/sections/HeroSection'
import { Briefcase, FileText } from 'lucide-react'

const FLOW_STEPS = [
  {
    number: '1',
    title: 'Set up your profile',
    path: '/profile',
    description: 'Enter your verified facts so nothing is fabricated.',
  },
  {
    number: '2',
    title: 'Discover jobs',
    path: '/jobs',
    description: 'Scan and find open roles across ATS providers.',
  },
  {
    number: '3',
    title: 'Evaluate your resume',
    path: '/resume',
    description: 'Score your tailored resume against a job description.',
  },
  {
    number: '4',
    title: 'Review & approve',
    path: '/review',
    description: 'Review the packet and confirm before anything is sent.',
  },
  {
    number: '5',
    title: 'Track & follow up',
    path: '/tracker',
    description: 'Track submissions and prepare follow-up drafts.',
  },
]

const QUICK_STATS = [
  { label: 'Discovered', value: '0' },
  { label: 'Platform Confirmed', value: '0' },
  { label: 'Withdrawn', value: '0' },
  { label: 'Interviews', value: '0' },
]

export default function CommandCenter() {
  return (
    <div className="min-h-screen bg-nb-yellow relative overflow-x-hidden">
      <div className="nb-dot-pattern absolute inset-0 opacity-10 pointer-events-none" />

      {/* Marketed hero */}
      <HeroSection />

      {/* Flow overview */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <h2 className="font-cabinet font-bold text-2xl text-nb-black mb-10">
          How to use this application
        </h2>
        <div className="flex flex-col md:flex-row gap-8 items-start">
          {FLOW_STEPS.map((step) => (
            <div
              key={step.number}
              className="flex flex-col gap-4 relative w-full md:w-auto"
            >
              {/* Step circle */}
              <div className="w-10 h-10 rounded-full border-4 border-nb-black flex items-center justify-center shrink-0 z-10 bg-nb-yellow">
                <span className="font-cabinet font-bold text-nb-black text-lg">
                  {step.number}
                </span>
              </div>

              <div className="space-y-2">
                <Link
                  to={step.path}
                  className="font-cabinet font-bold text-xl text-nb-black hover:underline"
                >
                  {step.title}
                </Link>
                <p className="font-satoshi text-sm text-nb-black opacity-80 max-w-xs">
                  {step.description}
                </p>
              </div>

              {/* Connector line */}
              {FLOW_STEPS.indexOf(step) < FLOW_STEPS.length - 1 && (
                <div className="absolute left-4 top-14 bottom-14 w-px bg-nb-black" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Quick stats */}
      <section className="max-w-7xl mx-auto px-4 py-16 border-t-2 border-b-2 border-nb-black">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {QUICK_STATS.map((stat) => (
            <div
              key={stat.label}
              className="p-6 border-2 border-nb-black bg-nb-white text-center"
            >
              <div className="text-3xl font-cabinet font-bold text-nb-black">
                {stat.value}
              </div>
              <div className="font-satoshi text-sm text-nb-black opacity-80 uppercase tracking-tighter mt-2">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quick actions */}
      <section className="max-w-7xl mx-auto px-4 py-24">
        <h2 className="font-cabinet font-bold text-2xl text-nb-black mb-8">
          Quick actions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link to="/jobs" className="p-8 border-2 border-nb-black bg-nb-white text-center flex flex-col items-center justify-center gap-4 group hover:bg-nb-yellow transition-colors">
            <Briefcase className="w-8 h-8" />
            <span className="font-cabinet font-bold text-xl text-nb-black">
              Discover Jobs
            </span>
          </Link>
          <Link
            to="/resume"
            className="p-8 border-2 border-nb-black bg-nb-white text-center flex flex-col items-center justify-center gap-4 group hover:bg-nb-yellow transition-colors"
          >
            <FileText className="w-8 h-8" />
            <span className="font-cabinet font-bold text-xl text-nb-black">
              Evaluate Resume
            </span>
          </Link>
        </div>
      </section>
    </div>
  )
}
