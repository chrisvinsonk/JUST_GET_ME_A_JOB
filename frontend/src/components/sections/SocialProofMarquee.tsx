export function SocialProofMarquee() {
  const brands = [
    'ACME', 'GLOBEX', 'SOYLAND', 'HOOLI', 'UMBRELLA', 'STARK', 'WAYNE', 'APERTURE',
    'BLACK_MESA', 'CYBERDYNE', 'MUTANT', 'OCEANIC', 'VAULT_TECH', 'WONKA',
  ]

  return (
    <section className="nb-marquee-container relative">
      <div className="nb-marquee-content flex gap-12 py-6">
        {brands.map((brand) => (
          <span
            key={brand}
            className="font-cabinet font-bold text-nb-sage text-xl opacity-50 select-none"
          >
            {brand}
          </span>
        ))}
        {brands.map((brand) => (
          <span
            key={brand + '-2'}
            className="font-cabinet font-bold text-nb-sage text-xl opacity-50 select-none"
          >
            {brand}
          </span>
        ))}
      </div>
    </section>
  )
}