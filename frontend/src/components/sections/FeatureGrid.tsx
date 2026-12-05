import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistIconBox } from '@/components/ui/NeoBrutalistIconBox'
import { Target, BarChart3, FileText, Mail, Clock, TrendingUp } from 'lucide-react'

export function FeatureGrid() {
  const features = [
    {
      icon: Target,
      title: 'Assisted Execution',
      description: 'Every application and email requires your explicit confirmation. Nothing is sent automatically.',
    },
    {
      icon: BarChart3,
      title: 'Match Scoring',
      description: 'Role-based scores rank jobs — they never block. Low-scoring jobs remain visible with clear rationale.',
    },
    {
      icon: FileText,
      title: 'Resume Evaluation',
      description: 'Hiring Agent-powered evaluation with category scores, evidence, and improvement recommendations.',
    },
    {
      icon: Mail,
      title: 'Email Applications',
      description: 'Personalized email drafts with correct resume attachments. You review and send each one.',
    },
    {
      icon: Clock,
      title: 'Follow-Ups',
      description: 'Five-day default follow-up drafts, configurable, suppressed when replies exist.',
    },
    {
      icon: TrendingUp,
      title: 'Weekly Analytics',
      description: 'Funnel metrics and learning recommendations — you approve all changes.',
    },
  ]

  return (
    <section className="nb-dot-pattern py-20 px-4 border-t-2 border-b-2 border-nb-black">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {features.map((feature) => (
            <NeoBrutalistCard key={feature.title} variant="white" size="standard" className="p-6">
              <NeoBrutalistIconBox variant="sage" size="md">
                <feature.icon className="w-5 h-5 text-nb-black" />
              </NeoBrutalistIconBox>
              <h3 className="font-cabinet font-bold text-2xl text-nb-black mt-4 mb-2">
                {feature.title}
              </h3>
              <p className="font-satoshi text-sm text-nb-black">
                {feature.description}
              </p>
            </NeoBrutalistCard>
          ))}
        </div>
      </div>
    </section>
  )
}
