export function Footer() {
  const columns = [
    {
      title: 'Product',
      links: ['Features', 'Pricing', 'Integrations', 'Changelog'],
    },
    {
      title: 'Company',
      links: ['About', 'Blog', 'Careers', 'Contact'],
    },
    {
      title: 'Legal',
      links: ['Privacy', 'Terms', 'Security', 'License'],
    },
    {
      title: 'Resources',
      links: ['Docs', 'API', 'Status', 'Help'],
    },
  ]

  return (
    <footer className="bg-nb-charcoal text-nb-white py-12 px-4 border-t-2 border-nb-black">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="font-cabinet font-bold text-nb-yellow text-sm mb-4 uppercase tracking-tighter">
                {col.title}
              </h3>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link}>
                    <a
                      href={`#${link.toLowerCase()}`}
                      className="font-satoshi text-sm text-nb-sage hover:text-nb-yellow transition-colors"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t-2 border-nb-gray-272727 pt-8 flex flex-col md:flex-row justify-between items-center">
          <div className="font-cabinet font-bold text-nb-white text-sm mb-4 md:mb-0">
            © 2026 just get me a job. All rights reserved.
          </div>
          <div className="flex gap-4">
            {['Twitter', 'GitHub', 'LinkedIn'].map((platform) => (
              <a
                key={platform}
                href={`#${platform.toLowerCase()}`}
                className="w-6 h-6 border-2 border-nb-gray-272727 flex items-center justify-center hover:bg-nb-yellow hover:text-nb-black transition-colors"
              >
                <span className="text-xs">{platform[0]}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}