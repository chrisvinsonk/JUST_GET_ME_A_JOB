import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistPill } from '@/components/ui/NeoBrutalistPill'

export function UseCasePersonas() {
  const personas = [
    {
      color: 'sage',
      title: 'Career Changer',
      description: 'Transitioning to a new field with verified experience and targeted match scoring.',
    },
    {
      color: 'yellow',
      title: 'Recent Graduate',
      description: 'Entry-level applications with AI fluency scoring and project-based evaluation.',
    },
    {
      color: 'charcoal',
      title: 'Senior Engineer',
      description: 'Production experience weighting with open source contribution analysis.',
    },
  ] as const

  return (
    <section className="py-20 px-4 bg-nb-white">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {personas.map((persona) => (
            <NeoBrutalistCard
              key={persona.title}
              variant={persona.color}
              size="standard"
              className={`p-6 ${persona.color === 'charcoal' ? 'text-nb-white' : ''}`}
            >
              <NeoBrutalistPill variant={persona.color === 'yellow' ? 'yellow' : 'white'}>
                {persona.title}
              </NeoBrutalistPill>
              <p className="font-satoshi text-sm mt-4">
                {persona.description}
              </p>
            </NeoBrutalistCard>
          ))}
        </div>
      </div>
    </section>
  )
}
