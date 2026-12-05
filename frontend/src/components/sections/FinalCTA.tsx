import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'

export function FinalCTA() {
  return (
    <section className="nb-dot-pattern py-24 px-4 border-t-2 border-b-2 border-nb-black">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="font-cabinet font-extrabold text-5xl md:text-6xl text-nb-black tracking-tighter mb-6">
          Ready to apply with confidence?
        </h2>
        <p className="font-satoshi text-lg text-nb-black mb-8 max-w-xl mx-auto">
          Generate, evaluate, and improve your resumes. Everything stays under your control.
        </p>
        <NeoBrutalistButton variant="black" size="lg" asChild>
          <a href="/campaign" className="block">
            Create Your First Campaign
          </a>
        </NeoBrutalistButton>
      </div>
    </section>
  )
}