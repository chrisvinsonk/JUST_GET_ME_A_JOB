import { ButtonHTMLAttributes, forwardRef, Children, cloneElement, ReactElement } from 'react'
import { cn } from '@/lib/utils'

interface NeoBrutalistButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'black' | 'white'
  size?: 'sm' | 'md' | 'lg'
  asChild?: boolean
}

export const NeoBrutalistButton = forwardRef<HTMLButtonElement, NeoBrutalistButtonProps>(
  ({ className, variant = 'black', size = 'md', children, asChild, ...props }, ref) => {
    const baseStyles = 'nb-button font-bold font-satoshi uppercase tracking-tighter transition-all duration-200'

    const variants = {
      black: 'nb-button bg-nb-black text-nb-white border-nb-black',
      white: 'nb-button-white bg-nb-white text-nb-black border-nb-black',
    }

    const sizes = {
      sm: 'px-4 py-2 text-sm',
      md: 'px-6 py-3 text-base',
      lg: 'px-8 py-4 text-lg',
    }

    const mergedClassName = cn(baseStyles, variants[variant], sizes[size], className)

    if (asChild) {
      const child = Children.only(children) as ReactElement
      return cloneElement(child, {
        ...props,
        ref: ref as unknown as React.Ref<unknown>,
        className: cn(child.props.className as string | undefined, mergedClassName),
      })
    }

    return (
      <button
        ref={ref}
        className={mergedClassName}
        {...props}
      >
        {children}
      </button>
    )
  }
)

NeoBrutalistButton.displayName = 'NeoBrutalistButton'
