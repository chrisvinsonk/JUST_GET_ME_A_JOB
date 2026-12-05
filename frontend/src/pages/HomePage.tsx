import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { Play, ArrowRight, Briefcase, FileText, Zap } from 'lucide-react'

const FLOW_STEPS = [
  {
    icon: <Briefcase className="w-8 h-8 fill-current" />,
    title: 'Search & scrape',
    desc: 'Discovers jobs across configured ATS boards and portals.',
  },
  {
    icon: <Zap className="w-8 h-8 fill-current" />,
    title: 'Score & order',
    desc: 'Scores every job against your verified profile, ranked best-first.',
  },
  {
    icon: <FileText className="w-8 h-8 fill-current" />,
    title: 'Tailor & apply',
    desc: 'Generates a tailored resume and applies up to your target.',
  },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [hovered, setHovered] = useState(false)

  const handleLetsGo = () => {
    navigate('/pipeline')
  }

  return (
    <Layout>
      <div className="min-h-screen relative overflow-hidden">
        {/* Dot pattern */}
        <div className="nb-dot-pattern absolute inset-0 opacity-12 pointer-events-none" />

        {/* Top-left decorative mark */}
        <div className="absolute top-16 left-8 w-1 h-20 bg-nb-black" />
        <div className="absolute top-16 left-8 w-20 h-1 bg-nb-black" />

        <div className="max-w-7xl mx-auto px-4 py-32">
          {/* Header / brand */}
          <div className="flex items-start justify-between mb-20">
            <div>
              <Link to="/" className="flex items-center gap-2">
                <img src="/logo.svg" alt="just get me a job" className="h-8 w-auto block" />
                <span className="font-cabinet font-bold text-nb-black text-2xl tracking-tighter">
                  just get me a job
                </span>
              </Link>
            </div>
          </div>

          {/* Hero */}
          <div className="text-center mb-24">
            <span className="inline-block px-4 py-1.5 border-2 border-nb-black bg-nb-white font-satoshi font-bold text-sm uppercase tracking-tighter shadow-[4px_4px_0px_0px_#000]">
              Automated application pipeline
            </span>
            <h1 className="font-cabinet font-extrabold text-nb-black text-5xl md:text-7xl mb-8 leading-tight">
              Let’s get you a job.
            </h1>
            <p className="font-satoshi text-nb-black text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed opacity-90">
              Tell the pipeline what you’re looking for, press go, and it searches,
              scores, tailors your resume, and applies — up to your minimum target.
              One go-ahead, everything after is automatic.
            </p>

            <NeoBrutalistButton
              variant="black"
              size="lg"
              onClick={handleLetsGo}
              className="inline-flex items-center gap-2 px-10 py-4 text-xl hover:scale-[1.02] transition-transform active:scale-[0.98] shadow-[6px_6px_0px_0px_#000]"
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              style={{ transform: hovered ? 'scale(1.02)' : 'scale(1)' }}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Let’s go</span>
              <ArrowRight className="w-5 h-5 fill-current" />
            </NeoBrutalistButton>
          </div>

          {/* How it works */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20">
            {FLOW_STEPS.map((step, i) => (
              <NeoBrutalistCard
                key={i}
                variant="white"
                size="standard"
                className="p-8 text-center shadow-[4px_4px_0px_0px_#000]"
              >
                <div className="w-10 h-10 rounded bg-nb-black text-nb-white flex items-center justify-center mx-auto mb-4 font-bold font-satoshi">
                  {i + 1}
                </div>
                <div>{step.icon}</div>
                <h3 className="font-cabinet font-bold text-nb-black text-lg mt-4 mb-2">
                  {step.title}
                </h3>
                <p className="font-satoshi text-sm text-nb-black opacity-80 leading-relaxed">
                  {step.desc}
                </p>
              </NeoBrutalistCard>
            ))}
          </div>

          {/* Quick stats */}
          <NeoBrutalistCard variant="yellow" size="large" className="p-10 shadow-[8px_8px_0px_0px_#000]">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div>
                <h2 className="font-cabinet font-bold text-nb-black text-xl mb-2">
                  Minimum friction
                </h2>
                <p className="font-satoshi text-nb-black text-sm opacity-80 leading-relaxed max-w-md">
                  Open the app → pick your parameters → press enter. The pipeline
                  handles discovery, scoring, resume tailoring, and application
                  up to your minimum target, then tells you exactly how far it got.
                </p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-cabinet font-bold text-nb-black">
                  1
                </div>
                <div className="font-satoshi text-xs text-nb-black opacity-80 uppercase tracking-tighter">
                  go-ahead
                </div>
              </div>
            </div>
          </NeoBrutalistCard>
        </div>
      </div>
    </Layout>
  )
}
