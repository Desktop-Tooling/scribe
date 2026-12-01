import { For, Show } from 'solid-js';
import { cn } from '../../lib/utils';
import type { AuthStatus, VcsProfile } from '../../lib/tauri';
import { Button } from '../../components/ui/button';

export function AuthDropdown(props: {
  profiles: VcsProfile[];
  statuses: Record<string, AuthStatus>;
  onLogout: (id: string) => void;
  onConnect: (id: string) => void;
}) {
  return (
    <div class="absolute right-0 top-full mt-2 w-72 bg-popover border border-border rounded-2xl shadow-2xl overflow-hidden z-50 py-1.5">
      <For each={props.profiles}>
        {(p) => {
          const status = () => props.statuses[p.id] ?? { authenticated: false };
          return (
            <div class="px-4 py-3 border-b border-border/60 last:border-0 hover:bg-accent/40 transition-colors">
              <div class="flex items-center justify-between mb-1">
                <span class="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  {p.name}
                </span>
                <Show when={status().authenticated}>
                  <Button variant="destructive" size="sm" onClick={() => props.onLogout(p.id)} class="h-6 px-2 text-[10px]">
                    Logout
                  </Button>
                </Show>
              </div>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <div
                    class={cn(
                      'w-2 h-2 rounded-full shrink-0',
                      status().authenticated ? 'bg-emerald-500' : 'bg-muted-foreground/40'
                    )}
                  />
                  <span class="text-xs font-medium text-foreground truncate">
                    {status().authenticated ? status().username : 'Not connected'}
                  </span>
                </div>
                <Show when={!status().authenticated}>
                  <Button variant="ghost" size="sm" onClick={() => props.onConnect(p.id)} class="h-6 px-2 text-[10px] text-primary">
                    Connect
                  </Button>
                </Show>
              </div>
            </div>
          );
        }}
      </For>
    </div>
  );
}
