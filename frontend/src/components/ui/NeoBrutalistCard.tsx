import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface NeoBrutalistCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'white' | 'yellow' | 'charcoal' | 'sage' | 'gray-f4' | 'testimonial'
  size?: 'standard' | 'large'
}

export const NeoBrutalistCard = forwardRef<HTMLDivElement, NeoBrutalistCardProps>(
  ({ className, variant = 'white', size = 'standard', children, ...props }, ref) => {
    const baseStyles = 'overflow-hidden transition-all duration-200'
    
    const variants = {
      white: 'nb-card bg-nb-white',
      yellow: 'nb-card-yellow bg-nb-yellow',
      charcoal: 'nb-card-charcoal bg-nb-charcoal text-nb-white',
      sage: 'nb-card-sage bg-nb-sage text-nb-black',
      'gray-f4': 'nb-card-gray-f4 bg-nb-gray-f4f4f5',
      testimonial: 'nb-testimonial-card',
    }

    const sizes = {
      standard: 'box-shadow-nb-standard',
      large: 'box-shadow-nb-large',
    }

    return (
      <div
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)

NeoBrutalistCard.displayName = 'NeoBrutalistCard'