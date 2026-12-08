import { createSignal, For, Show } from 'solid-js';
import { Dialog } from '@kobalte/core/dialog';
import { Tabs } from '@kobalte/core/tabs';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '../../components/ui/icons';
import { Button, ThemeButton } from '../../components/ui/button';
import { PreferenceToggle } from '../../components/ui/switch';
import { Badge } from '../../components/ui/badge';
import { scribeApi, type AuthStatus, type ToolStatus, type VcsProfile } from '../../lib/tauri';
import { UpdatesDiagnosticsBox } from './UpdatesDiagnosticsBox';

export function SettingsModal(props: {
  open: boolean;
  theme: 'light' | 'dark' | 'auto';
  setTheme: (t: 'light' | 'dark' | 'auto') => void;
  autoSave: boolean;
  setAutoSave: (v: boolean) => void;
  profiles: VcsProfile[];
  authStatuses: Record<string, AuthStatus>;
  toolStatus: ToolStatus;
  onRefreshTools: () => Promise<void>;
  onClose: () => void;
}) {
  return (
    <Dialog open={props.open} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <div class="fixed inset-0 z-50 flex items-center justify-center p-6">
          <Dialog.Content class="max-w-2xl w-full bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[560px]">
            <div class="px-6 py-4 border-b border-border flex items-center justify-between bg-secondary/40">
              <div>
                <Dialog.Title class="text-base font-bold text-foreground">Scribe Settings</Dialog.Title>
                <Dialog.Description class="text-xs text-muted-foreground">
                  Theme, VCS profiles, and native Dlang toolchain status
                </Dialog.Description>
              </div>
              <Button variant="ghost" size="icon" onClick={props.onClose} title="Close">
                <XIcon size={16} />
              </Button>
            </div>

            <Tabs defaultValue="general" orientation="vertical" class="flex-1 flex overflow-hidden">
              <Tabs.List class="w-44 border-r border-border bg-secondary/20 p-4 flex flex-col gap-1.5">
                <Tabs.Trigger
                  value="general"
                  class="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-accent data-[selected]:bg-primary/15 data-[selected]:text-primary cursor-pointer"
                >
                  General
                </Tabs.Trigger>
                <Tabs.Trigger
                  value="updates"
                  class="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-accent data-[selected]:bg-primary/15 data-[selected]:text-primary cursor-pointer"
                >
                  Updates &amp; Diagnostics
                </Tabs.Trigger>
                <Tabs.Trigger
                  value="profiles"
                  class="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-accent data-[selected]:bg-primary/15 data-[selected]:text-primary cursor-pointer"
                >
                  VCS Profiles
                </Tabs.Trigger>
                <Tabs.Trigger
                  value="tools"
                  class="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-muted-foreground hover:bg-accent data-[selected]:bg-primary/15 data-[selected]:text-primary cursor-pointer"
                >
                  Toolchain
                </Tabs.Trigger>
              </Tabs.List>

              <div class="flex-1 p-6 overflow-y-auto">
                <Tabs.Content value="updates" class="space-y-4 outline-none">
                  <UpdatesDiagnosticsBox />
                </Tabs.Content>

                <Tabs.Content value="general" class="space-y-6 outline-none">
                  <div>
                    <div class="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2.5">
                      Appearance
                    </div>
                    <div class="flex p-1 bg-secondary rounded-2xl gap-1 border border-border">
                      <ThemeButton active={props.theme === 'light'} label="Light" onClick={() => props.setTheme('light')} />
                      <ThemeButton active={props.theme === 'dark'} label="Dark" onClick={() => props.setTheme('dark')} />
                      <ThemeButton active={props.theme === 'auto'} label="Auto" onClick={() => props.setTheme('auto')} />
                    </div>
                  </div>

                  <PreferenceToggle
                    label="Auto-save Drafts"
                    description="Automatically save edits to disk as you write"
                    active={props.autoSave}
                    onToggle={(v) => props.setAutoSave(v)}
                  />
                </Tabs.Content>

                <Tabs.Content value="profiles" class="space-y-3 outline-none">
                  <For each={props.profiles}>
                    {(p) => {
                      const status = () => props.authStatuses[p.id] ?? { authenticated: false };
                      return (
                        <div class="p-4 bg-secondary/40 border border-border rounded-2xl flex items-center justify-between">
                          <div>
                            <div class="text-sm font-bold flex items-center gap-2">
                              {p.name}
                              <Badge variant={status().authenticated ? 'success' : 'muted'}>
                                {status().authenticated ? status().username ?? 'Connected' : 'Offline'}
                              </Badge>
                            </div>
                            <div class="text-xs text-muted-foreground mt-0.5">{p.host}</div>
                          </div>
                        </div>
                      );
                    }}
                  </For>
                </Tabs.Content>

                <Tabs.Content value="tools" class="space-y-3 outline-none">
                  <ToolStatusRow label="Git" cmd="git" installed={props.toolStatus.git} wingetId="Git.Git" onInstalled={props.onRefreshTools} />
                  <ToolStatusRow label="GitHub CLI (gh)" cmd="gh" installed={props.toolStatus.gh} wingetId="GitHub.cli" onInstalled={props.onRefreshTools} />
                  <ToolStatusRow label="Hugo Extended" cmd="hugo" installed={props.toolStatus.hugo} wingetId="Hugo.Hugo.Extended" onInstalled={props.onRefreshTools} />
                  <ToolStatusRow label="Pandoc" cmd="pandoc" installed={props.toolStatus.pandoc} wingetId="JohnMacFarlane.Pandoc" onInstalled={props.onRefreshTools} />
                </Tabs.Content>
              </div>
            </Tabs>

            <div class="px-6 py-3.5 border-t border-border bg-secondary/30 flex justify-end">
              <Button variant="secondary" onClick={props.onClose}>
                Done
              </Button>
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog>
  );
}

function ToolStatusRow(props: {
  label: string;
  cmd: string;
  installed: boolean;
  wingetId: string;
  onInstalled: () => Promise<void>;
}) {
  const [working, setWorking] = createSignal(false);
  const [resolvedPath, setResolvedPath] = createSignal<string | null>(null);
  const [message, setMessage] = createSignal<string | null>(null);

  const onInspectPath = async () => {
    const p = await scribeApi.getToolPath(props.cmd);
    setResolvedPath(p);
  };

  const onInstall = async () => {
    setWorking(true);
    setMessage(null);
    try {
      const res = await scribeApi.installTool(props.wingetId);
      setMessage(res.success ? 'Installed successfully.' : res.error ?? 'Installation failed.');
      await props.onInstalled();
    } finally {
      setWorking(false);
    }
  };

  return (
    <div class="p-4 bg-secondary/40 rounded-2xl border border-border">
      <div class="flex items-center justify-between gap-3">
        <button type="button" onClick={onInspectPath} class="flex items-center gap-3 text-left cursor-pointer group">
          <Show
            when={props.installed}
            fallback={<AlertTriangleIcon size={18} class="text-amber-400" />}
          >
            <CheckCircleIcon size={18} class="text-emerald-400" />
          </Show>
          <div>
            <div class="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
              {props.label}
            </div>
            <div class="text-[11px] text-muted-foreground">Click to inspect executable path</div>
          </div>
        </button>

        <Show
          when={!props.installed}
          fallback={<Badge variant="success">Installed</Badge>}
        >
          <Button variant="outline" size="sm" disabled={working()} onClick={onInstall}>
            {working() ? 'Installing...' : 'Install'}
          </Button>
        </Show>
      </div>

      <Show when={resolvedPath()}>
        {(p) => <div class="mt-2 pl-7 text-[11px] font-mono text-muted-foreground truncate">{p()}</div>}
      </Show>
      <Show when={message()}>
        {(m) => <div class="mt-2 pl-7 text-xs text-primary">{m()}</div>}
      </Show>
    </div>
  );
}
