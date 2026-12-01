import { createEffect, createMemo, createSignal, For, Show } from 'solid-js';
import { CpuIcon, EyeIcon, MonitorIcon, ZapIcon } from '../../components/ui/icons';
import { Button, ToolbarButton } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../lib/utils';
import type { MarkupSpec, PreviewViewerSpec } from '../../config/markup';
import type { ToolStatus } from '../../lib/tauri';

export function PreviewPane(props: {
  currentFile: string | null;
  previewUrl: string | null;
  previewHtml: string | null;
  format: string;
  markupConfig: Record<string, MarkupSpec>;
  toolStatus: ToolStatus;
  onInstallEngine: (viewer: PreviewViewerSpec) => Promise<void>;
  onStartServer: () => Promise<void>;
}) {
  const [simWidth, setSimWidth] = createSignal(1024);
  const [previewScale, setPreviewScale] = createSignal(1);
  const [mode, setMode] = createSignal<'preview' | 'engines'>('preview');
  const [selectedViewer, setSelectedViewer] = createSignal<PreviewViewerSpec | null>(null);
  const [installingId, setInstallingId] = createSignal<string | null>(null);
  let paneRef: HTMLDivElement | undefined;

  const formatSpec = createMemo(() => props.markupConfig[props.format] ?? props.markupConfig.md);
  const viewers = createMemo(() => formatSpec().viewers);
  const installedViewers = createMemo(() =>
    viewers().filter((v) => v.toolKey && props.toolStatus[v.toolKey])
  );
  const missingViewers = createMemo(() =>
    viewers().filter((v) => !v.toolKey || !props.toolStatus[v.toolKey])
  );

  // Reset selected viewer when file changes
  createEffect(
    () => props.currentFile,
    () => {
      setSelectedViewer(null);
    }
  );

  // Scale canvas proportionally to container width
  createEffect(
    () => simWidth(),
    (width) => {
      const el = paneRef;
      if (!el) return;
      const update = () => {
        const available = Math.max(240, el.clientWidth - 64);
        setPreviewScale(width > available ? available / width : 1);
      };
      update();
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }
  );

  const handleInstall = async (viewer: PreviewViewerSpec) => {
    setInstallingId(viewer.id);
    try {
      await props.onInstallEngine(viewer);
    } finally {
      setInstallingId(null);
    }
  };

  const hasLiveCanvas = () => Boolean(props.previewUrl || props.previewHtml);

  return (
    <div
      ref={(el) => (paneRef = el)}
      class="flex-1 bg-secondary/25 flex flex-col relative overflow-auto"
    >
      {/* Top Preview Control & Width Slider Bar */}
      <div class="sticky top-0 left-0 right-0 h-11 bg-card/90 border-b border-border backdrop-blur-md flex items-center px-5 gap-4 z-30 shrink-0">
        <span class="text-[10px] font-black uppercase tracking-widest text-muted-foreground shrink-0">
          Page Width
        </span>
        <input
          type="range"
          min="320"
          max="2560"
          value={simWidth()}
          onInput={(e) => setSimWidth(parseInt(e.currentTarget.value, 10))}
          class="flex-1 accent-primary h-1.5 bg-muted rounded-full cursor-pointer"
        />
        <span class="text-[11px] font-mono text-muted-foreground w-14 text-right tabular-nums">
          {simWidth()}px
        </span>

        <div class="h-4 w-px bg-border" />

        <div class="flex items-center gap-1.5">
          <Show when={props.currentFile}>
            <ToolbarButton
              icon={<EyeIcon size={14} />}
              title="Live Preview"
              active={mode() === 'preview'}
              onClick={() => setMode('preview')}
            />
            <ToolbarButton
              icon={<CpuIcon size={14} />}
              title="Install Preview Engines"
              active={mode() === 'engines'}
              onClick={() => setMode('engines')}
            />
          </Show>
          <Show when={installedViewers().length > 0 && missingViewers().length > 0}>
            <For each={missingViewers()}>
              {(v) => (
                <ToolbarButton
                  icon={v.icon()}
                  title={`Install ${v.label}`}
                  onClick={() => {
                    setSelectedViewer(v);
                    setMode('engines');
                  }}
                />
              )}
            </For>
          </Show>
        </div>
      </div>

      {/* Main Preview Content */}
      <div class="flex-1 p-8 flex flex-col">
        <Show
          when={props.currentFile}
          fallback={
            <div class="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3">
              <MonitorIcon size={44} class="opacity-20" />
              <p class="text-[11px] uppercase font-bold tracking-[0.25em] opacity-50">
                Select a file to preview
              </p>
            </div>
          }
        >
          <Show
            when={mode() === 'preview' && hasLiveCanvas()}
            fallback={
              <div class="flex-1 flex flex-col items-center justify-start pt-6 gap-7 max-w-2xl mx-auto w-full">
                <div class="text-center space-y-1.5">
                  <div class="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary/15 text-primary mb-2">
                    <CpuIcon size={24} />
                  </div>
                  <h3 class="text-xl font-black tracking-tight text-foreground">
                    Install Preview Engines
                  </h3>
                  <p class="text-xs text-muted-foreground uppercase tracking-widest">
                    Engines applicable to {formatSpec().label}
                  </p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
                  <For each={viewers()}>
                    {(v) => {
                      const isSelected = () => selectedViewer()?.id === v.id;
                      const isInstalled = () => Boolean(v.toolKey && props.toolStatus[v.toolKey]);
                      return (
                        <button
                          type="button"
                          onClick={() => setSelectedViewer(v)}
                          class={cn(
                            'flex items-center justify-between gap-3 p-4 rounded-2xl border transition-all text-left cursor-pointer',
                            isSelected()
                              ? 'bg-primary/15 border-primary shadow-md'
                              : 'bg-card/80 border-border hover:bg-accent/50'
                          )}
                        >
                          <div class="flex items-center gap-3 min-w-0">
                            <div
                              class={cn(
                                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                                isSelected() ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary'
                              )}
                            >
                              {v.icon()}
                            </div>
                            <div class="min-w-0">
                              <div class="text-sm font-bold text-foreground truncate">{v.label}</div>
                              <div class="text-[10px] text-muted-foreground uppercase tracking-wider">
                                {isInstalled() ? 'Ready' : 'Click to compare'}
                              </div>
                            </div>
                          </div>
                          <Show when={isInstalled()}>
                            <Badge variant="success">Installed</Badge>
                          </Show>
                        </button>
                      );
                    }}
                  </For>
                </div>

                <Show when={selectedViewer()}>
                  {(viewer) => {
                    const isInstalled = () => Boolean(viewer().toolKey && props.toolStatus[viewer().toolKey!]);
                    return (
                      <div class="w-full p-6 bg-card border border-border rounded-3xl space-y-5 shadow-lg">
                        <div class="flex items-start gap-4">
                          <div class="p-3 bg-primary/15 text-primary rounded-xl shrink-0">
                            {viewer().icon()}
                          </div>
                          <div class="space-y-1.5">
                            <h4 class="text-base font-bold text-foreground">{viewer().label}</h4>
                            <p class="text-sm text-muted-foreground leading-relaxed">
                              {viewer().description}
                            </p>
                            <Show when={viewer().installHint}>
                              {(hint) => (
                                <p class="text-xs font-mono text-primary/90 pt-1">{hint()}</p>
                              )}
                            </Show>
                          </div>
                        </div>

                        <div class="flex items-center gap-3">
                          <Show
                            when={!isInstalled()}
                            fallback={
                              <Button
                                class="flex-1 h-11 uppercase tracking-widest"
                                onClick={async () => {
                                  await props.onStartServer();
                                  setMode('preview');
                                }}
                              >
                                <ZapIcon size={14} /> Launch {viewer().label} Server
                              </Button>
                            }
                          >
                            <Button
                              class="flex-1 h-11 uppercase tracking-widest"
                              disabled={installingId() === viewer().id || !viewer().wingetId}
                              onClick={() => handleInstall(viewer())}
                            >
                              <ZapIcon size={14} />{' '}
                              {installingId() === viewer().id
                                ? `Installing ${viewer().label}...`
                                : viewer().wingetId
                                  ? `Install ${viewer().label}`
                                  : `Manual Setup Required`}
                            </Button>
                          </Show>
                          <Button variant="secondary" class="h-11" onClick={() => setMode('preview')}>
                            Back to Live Preview
                          </Button>
                        </div>
                      </div>
                    );
                  }}
                </Show>
              </div>
            }
          >
            {/* Responsive Simulator Canvas */}
            <div
              class="mx-auto rounded-2xl overflow-hidden border border-border shadow-2xl bg-card transition-all duration-200 origin-top"
              style={{
                width: `${simWidth()}px`,
                'min-height': `${Math.max(460, Math.round(simWidth() * (9 / 16)))}px`,
                transform: `scale(${previewScale()})`,
              }}
            >
              <Show
                when={props.previewUrl}
                fallback={
                  <iframe
                    title="Scribe Native Preview"
                    srcdoc={props.previewHtml ?? ''}
                    sandbox="allow-same-origin"
                    class="w-full h-full border-none"
                    style={{ 'min-height': `${Math.max(460, Math.round(simWidth() * (9 / 16)))}px` }}
                  />
                }
              >
                {(url) => (
                  <iframe
                    title="SSG Dev Server Preview"
                    src={url()}
                    class="w-full h-full border-none"
                    style={{ 'min-height': `${Math.max(460, Math.round(simWidth() * (9 / 16)))}px` }}
                  />
                )}
              </Show>
            </div>
          </Show>
        </Show>
      </div>
    </div>
  );
}
