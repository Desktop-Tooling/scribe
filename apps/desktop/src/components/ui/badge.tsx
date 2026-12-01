import { cva, type VariantProps } from 'class-variance-authority';
import type { JSX } from '@solidjs/web';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary/15 text-primary border border-primary/30',
        secondary: 'bg-secondary text-secondary-foreground border border-border',
        success: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
        muted: 'bg-muted text-muted-foreground border border-border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge(props: VariantProps<typeof badgeVariants> & { class?: string; children?: JSX.Element }) {
  return <span class={cn(badgeVariants({ variant: props.variant }), props.class)}>{props.children}</span>;
}
