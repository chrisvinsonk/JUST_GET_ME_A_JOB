import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface NeoBrutalistIconBoxProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'sage' | 'yellow' | 'white'
  size?: 'sm' | 'md' | 'lg'
}

export const NeoBrutalistIconBox = forwardRef<HTMLDivElement, NeoBrutalistIconBoxProps>(
  ({ className, variant = 'sage', size = 'sm', children, ...props }, ref) => {
    const baseStyles = 'flex items-center justify-center border-2 border-nb-black'
    
    const variants = {
      sage: 'bg-nb-sage border-nb-black',
      yellow: 'bg-nb-yellow border-nb-black',
      white: 'bg-nb-white border-nb-black',
    }

    const sizes = {
      sm: 'w-4 h-4',
      md: 'w-6 h-6',
      lg: 'w-8 h-8',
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

NeoBrutalistIconBox.displayName = 'NeoBrutalistIconBox'