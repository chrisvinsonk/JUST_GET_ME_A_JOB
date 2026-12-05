import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface NeoBrutalistPillProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'white' | 'sage' | 'yellow' | 'black' | 'green' | 'gray' | 'blue'
}

export const NeoBrutalistPill = forwardRef<HTMLSpanElement, NeoBrutalistPillProps>(
  ({ className, variant = 'white', children, ...props }, ref) => {
    const baseStyles = 'px-3 py-1 border-2 border-nb-black font-bold font-satoshi text-xs uppercase rounded-full'

    const variants = {
      white: 'bg-nb-white text-nb-black border-nb-black',
      sage: 'bg-nb-sage text-nb-black border-nb-black',
      yellow: 'bg-nb-yellow text-nb-black border-nb-black',
      black: 'bg-nb-black text-nb-white border-nb-black',
      green: 'bg-nb-sage text-nb-black border-nb-black',
      gray: 'bg-nb-gray-f4f4f5 text-nb-black border-nb-black',
      blue: 'bg-nb-charcoal text-nb-white border-nb-black',
    }

    return (
      <span
        ref={ref}
        className={cn(baseStyles, variants[variant], className)}
        {...props}
      >
        {children}
      </span>
    )
  }
)

NeoBrutalistPill.displayName = 'NeoBrutalistPill'
