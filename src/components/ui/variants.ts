import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-label transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]',
  {
    variants: {
      variant: {
        primary: 'btn-logo-primary rounded-xl',
        secondary:
          'glass-subtle text-on-surface hover:bg-white/90 hover:border-primary/30 rounded-xl',
        container:
          'bg-primary-container/90 text-on-primary-container border border-primary/25 hover:bg-primary-container rounded-xl',
        ghost:
          'text-on-surface-variant hover:bg-white/65 hover:text-primary rounded-xl',
        destructive:
          'bg-error text-on-error hover:opacity-90 shadow-sm rounded-xl',
        link: 'text-primary hover:text-primary-hover hover:underline p-0 h-auto',
      },
      size: {
        sm: 'px-3.5 py-1.5 text-label-sm',
        md: 'px-4 py-2.5 text-label-lg',
        lg: 'px-6 py-3 text-label-lg',
        icon: 'w-9 h-9 rounded-full p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full font-label text-label-sm backdrop-blur-sm border transition-colors',
  {
    variants: {
      variant: {
        primary:
          'bg-primary-container/90 text-on-primary-container border-primary/25 px-3 py-1',
        mint:
          'bg-mint-container/90 text-on-mint-container border-mint/40 px-3 py-1',
        lavender:
          'bg-lavender-container/90 text-on-lavender-container border-lavender/25 px-3 py-1',
        coral:
          'bg-coral-container/90 text-on-coral-container border-coral/30 px-3 py-1',
        neutral:
          'bg-white/78 text-on-surface-variant border-white/88 px-3 py-1',
        numeric:
          'justify-center min-w-[20px] h-5 px-1.5 bg-gradient-to-br from-[#009984] to-[#007E72] text-on-primary border-transparent tabular-nums',
        'numeric-mint':
          'justify-center min-w-[20px] h-5 px-1.5 bg-mint-container text-on-mint-container border-mint/35 tabular-nums',
        'numeric-coral':
          'justify-center min-w-[20px] h-5 px-1.5 bg-coral-container text-on-coral-container border-coral/30 tabular-nums',
      },
    },
    defaultVariants: {
      variant: 'primary',
    },
  },
);
