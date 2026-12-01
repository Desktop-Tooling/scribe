import { Button as KobalteButton } from '@kobalte/core/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { JSX } from '@solidjs/web';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-sm hover:opacity-90 active:scale-[0.98]',
        secondary: 'bg-secondary text-secondary-foreground border border-border hover:bg-accent',
        ghost: 'text-muted-foreground hover:bg-accent hover:text-foreground',
        outline: 'border border-border bg-transparent hover:bg-accent hover:text-foreground',
        destructive: 'bg-destructive/15 text-destructive hover:bg-destructive/25',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-7 px-3 text-[11px]',
        icon: 'h-7 w-7 p-0 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps extends VariantProps<typeof buttonVariants> {
  class?: string;
  title?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
  children?: JSX.Element;
}

export function Button(props: ButtonProps) {
  return (
    <KobalteButton
      type={props.type ?? 'button'}
      title={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
      class={cn(buttonVariants({ variant: props.variant, size: props.size }), props.class)}
    >
      {props.children}
    </KobalteButton>
  );
}

export function ToolbarButton(props: { icon: JSX.Element; title: string; active?: boolean; onClick: () => void }) {
  return (
    <Button
      variant={props.active ? 'secondary' : 'ghost'}
      size="icon"
      title={props.title}
      onClick={props.onClick}
      class={props.active ? 'text-primary border-primary/40' : ''}
    >
      {props.icon}
    </Button>
  );
}

export function ThemeButton(props: { active: boolean; label: string; onClick: () => void }) {
  return (
    <KobalteButton
      type="button"
      onClick={props.onClick}
      class={cn(
        'flex-1 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer',
        props.active
          ? 'bg-primary text-primary-foreground shadow-md'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
      )}
    >
      {props.label}
    </KobalteButton>
  );
}
