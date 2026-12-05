import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'

export function Testimonials() {
  const testimonials = [
    {
      name: 'Sarah Chen',
      role: 'Software Engineer',
      content: 'The evaluation caught gaps I missed. My score went from 68 to 89 after following the improvement recommendations.',
      rating: 5,
    },
    {
      name: 'Marcus Rodriguez',
      role: 'Backend Developer',
      content: "Assisted execution means I never accidentally submit something I haven't reviewed. Peace of mind.",
      rating: 5,
    },
    {
      name: 'Elena Kovacs',
      role: 'Product Engineer',
      content: 'The ATS compatibility analysis identified formatting issues that would have filtered my resume.',
      rating: 4,
    },
  ]

  return (
    <section className="nb-dot-pattern py-20 px-4 bg-nb-sage">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t) => (
            <NeoBrutalistCard key={t.name} variant="white" size="standard" className="p-6 nb-testimonial-card">
              <div className="flex items-center gap-2 mb-4">
                {[1, 2, 3, 4, 5].map((star) => (
                  <span key={star} className="nb-star text-xs">
                    {star <= t.rating ? '★' : '☆'}
                  </span>
                ))}
              </div>
              <p className="font-satoshi text-sm text-nb-black mb-4">{t.content}</p>
              <div className="flex justify-between items-end">
                <div>
                  <div className="font-cabinet font-bold text-nb-black text-sm">{t.name}</div>
                  <div className="font-satoshi text-xs text-nb-black opacity-70">{t.role}</div>
                </div>
              </div>
            </NeoBrutalistCard>
          ))}
        </div>
      </div>
    </section>
  )
}
