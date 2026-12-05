import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { X, CheckCircle2 } from 'lucide-react'

export function ProblemVsSolution() {
  return (
    <section className="py-20 px-4 bg-nb-white">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Problem Card */}
          <NeoBrutalistCard variant="gray-f4" size="standard" className="p-8">
            <h3 className="font-cabinet font-bold text-xl text-nb-black mb-4">
              The Problem
            </h3>
            <ul className="space-y-3 text-nb-black font-satoshi text-sm">
              <li className="flex items-start gap-2">
                <X className="text-nb-black" size={4} />
                Mass-application spam without human review
              </li>
              <li className="flex items-start gap-2">
                <X className="text-nb-black" size={4} />
                Fabricated experience and skills
              </li>
              <li className="flex items-start gap-2">
                <X className="text-nb-black" size={4} />
                Bypassing CAPTCHA, MFA, and access controls
              </li>
              <li className="flex items-start gap-2">
                <X className="text-nb-black" size={4} />
                Scores used as hard eligibility gates
              </li>
            </ul>
          </NeoBrutalistCard>

          {/* Solution Card */}
          <NeoBrutalistCard variant="yellow" size="large" className="p-8">
            <h3 className="font-cabinet font-bold text-xl text-nb-black mb-4">
              The Solution
            </h3>
            <ul className="space-y-3 text-nb-black font-satoshi text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="text-nb-black" size={4} />
                Assisted execution — you review every submission
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="text-nb-black" size={4} />
                Only verified facts from your profile
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="text-nb-black" size={4} />
                No CAPTCHA/MFA bypass — user controls all actions
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="text-nb-black" size={4} />
                Scores rank jobs, never block applications
              </li>
            </ul>
          </NeoBrutalistCard>
        </div>
      </div>
    </section>
  )
}
