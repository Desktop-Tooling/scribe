import { Switch as KobalteSwitch } from '@kobalte/core/switch';
import { cn } from '../../lib/utils';

export function PreferenceToggle(props: {
  label: string;
  description: string;
  active: boolean;
  onToggle: (checked: boolean) => void;
}) {
  return (
    <KobalteSwitch
      checked={props.active}
      onChange={props.onToggle}
      class="flex items-center justify-between gap-4"
    >
      <div>
        <KobalteSwitch.Label class="text-sm font-semibold text-foreground block">
          {props.label}
        </KobalteSwitch.Label>
        <KobalteSwitch.Description class="text-[11px] text-muted-foreground block">
          {props.description}
        </KobalteSwitch.Description>
      </div>
      <KobalteSwitch.Input />
      <KobalteSwitch.Control
        class={cn(
          'w-10 h-5 rounded-full inline-flex items-center px-1 transition-colors cursor-pointer border border-border',
          props.active ? 'bg-primary border-primary' : 'bg-muted'
        )}
      >
        <KobalteSwitch.Thumb
          class={cn(
            'w-3.5 h-3.5 rounded-full bg-white shadow transition-transform',
            props.active ? 'translate-x-4' : 'translate-x-0'
          )}
        />
      </KobalteSwitch.Control>
    </KobalteSwitch>
  );
}
