export function HowItWorks() {
  const steps = [
    {
      number: '1',
      title: 'Discover Jobs',
      description: 'Run job discovery using scanning across ATS providers.',
    },
    {
      number: '2',
      title: 'Evaluate Resume',
      description: 'Hiring Agent evaluates your tailored resume against the job description with category scores.',
    },
    {
      number: '3',
      title: 'Review & Approve',
      description: 'You review the packet, approve improvements, and confirm submission — manually.',
    },
  ]

  return (
    <section className="py-20 px-4 bg-nb-charcoal text-nb-white">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row gap-12 items-start">
          {steps.map((step, index) => (
            <div key={step.number} className="flex flex-col gap-4 relative">
              {/* Step circle */}
              <div className="w-8 h-8 rounded-full border-4 border-nb-sage flex items-center justify-center shrink-0 z-10">
                <span className="font-cabinet font-bold text-nb-yellow text-sm">{step.number}</span>
              </div>

              <div className="space-y-2">
                <h3 className="font-cabinet font-bold text-lg text-nb-yellow">{step.title}</h3>
                <p className="font-satoshi text-sm text-nb-sage">
                  {step.description}
                </p>
              </div>

              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="absolute left-3 top-8 bottom-8 w-px bg-nb-gray-272727" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}