import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { ScribeLogo } from './components/ScribeLogo';
import { MARKUP_CONFIG, type PreviewViewerSpec } from './config/markup';
import { Button, ToolbarButton } from './components/ui/button';
import { Badge } from './components/ui/badge';
import {
  BoldIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CodeIcon,
  FileTextIcon,
  FolderOpenIcon,
  GitBranchIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  LoaderIcon,
  SaveIcon,
  SearchIcon,
  SettingsIcon,
  UploadCloudIcon,
  UserIcon,
} from './components/ui/icons';
import { AuthDropdown } from './features/auth/AuthDropdown';
import { FileTreeNode } from './features/explorer/FileTree';
import { SettingsModal } from './features/settings/SettingsModal';
import { PreviewPane } from './features/simulator/PreviewPane';
import {
  scribeApi,
  type AuthStatus,
  type GitStatus,
  type SsgInfo,
  type SsgNode,
  type ToolStatus,
  type VcsProfile,
} from './lib/tauri';
import { registerScribeWebMcp } from './lib/webmcp';
import { cn } from './lib/utils';

export default function App() {
  const [repoInput, setRepoInput] = createSignal('');
  const [activeRepoPath, setActiveRepoPath] = createSignal('');
  const [loading, setLoading] = createSignal(false);
  const [statusMessage, setStatusMessage] = createSignal<string | null>(null);

  const [toolStatus, setToolStatus] = createSignal<ToolStatus>({
    git: false,
    gh: false,
    glab: false,
    winget: false,
    hugo: false,
    pandoc: false,
    antora: false,
    asciidoctor: false,
    jekyll: false,
    centrmark: false,
  });
  const [profiles, setProfiles] = createSignal<VcsProfile[]>([]);
  const [authStatuses, setAuthStatuses] = createSignal<Record<string, AuthStatus>>({});
  const [isCheckingAuth, setIsCheckingAuth] = createSignal(true);

  const [ssgInfo, setSsgInfo] = createSignal<SsgInfo | null>(null);
  const [gitStatus, setGitStatus] = createSignal<GitStatus>({
    isGitRepo: false,
    dirty: false,
    branch: 'main',
    changedCount: 0,
  });
  const [fileTree, setFileTree] = createSignal<SsgNode[]>([]);
  const [currentFile, setCurrentFile] = createSignal<string | null>(null);
  const [editorContent, setEditorContent] = createSignal('');
  const [dirtyBuffer, setDirtyBuffer] = createSignal(false);
  const [previewUrl, setPreviewUrl] = createSignal<string | null>(null);
  const [previewHtml, setPreviewHtml] = createSignal<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = createSignal(true);
  const [authMenuOpen, setAuthMenuOpen] = createSignal(false);
  const [settingsOpen, setSettingsOpen] = createSignal(false);
  const [theme, setTheme] = createSignal<'light' | 'dark' | 'auto'>('auto');
  const [autoSave, setAutoSave] = createSignal(true);

  let editorRef: HTMLTextAreaElement | undefined;

  const resolvedTheme = createMemo<'dark' | 'light'>(() => {
    if (theme() === 'dark') return 'dark';
    if (theme() === 'light') return 'light';
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  const fileFormat = createMemo(() => {
    const file = currentFile();
    if (!file) return 'md';
    const ext = file.split('.').pop()?.toLowerCase() ?? 'md';
    if (ext === 'markdown' || ext === 'mdx') return 'md';
    if (ext === 'asciidoc') return 'adoc';
    if (ext === 'mediawiki') return 'wiki';
    return MARKUP_CONFIG[ext] ? ext : 'md';
  });

  // Apply theme class to root element
  createEffect(
    () => resolvedTheme(),
    (mode) => {
      const root = document.documentElement;
      root.classList.toggle('theme-light', mode === 'light');
      root.classList.toggle('theme-dark', mode === 'dark');
    }
  );

  // Live preview render via native Dlang engine (debounced)
  createEffect(
    () => [currentFile(), editorContent(), fileFormat(), resolvedTheme()] as const,
    ([file, content, fmt, mode]) => {
      if (!file) {
        setPreviewHtml(null);
        return;
      }
      const timer = setTimeout(async () => {
        try {
          const out = await scribeApi.renderPreview(content, fmt, mode);
          setPreviewHtml(out.html);
        } catch (err) {
          console.error('Preview render failed:', err);
        }
      }, 140);
      return () => clearTimeout(timer);
    }
  );

  // Optional auto-save to disk
  createEffect(
    () => [autoSave(), dirtyBuffer(), activeRepoPath(), currentFile(), editorContent()] as const,
    ([enabled, isDirty, repo, file, content]) => {
      if (!enabled || !isDirty || !repo || !file) return;
      const timer = setTimeout(async () => {
        try {
          const ok = await scribeApi.writeFile(repo, file, content);
          if (ok) {
            setDirtyBuffer(false);
            const st = await scribeApi.getGitStatus(repo);
            setGitStatus(st);
          }
        } catch (err) {
          console.error('Auto-save error:', err);
        }
      }, 900);
      return () => clearTimeout(timer);
    }
  );

  const refreshTools = async () => {
    const tools = await scribeApi.checkTools();
    setToolStatus(tools);
  };

  const refreshAuth = async (profs: VcsProfile[]) => {
    setIsCheckingAuth(true);
    const statuses: Record<string, AuthStatus> = {};
    for (const p of profs) {
      statuses[p.id] = await scribeApi.checkAuth(p.id);
    }
    setAuthStatuses(statuses);
    setIsCheckingAuth(false);
  };

  const openFile = async (relPath: string) => {
    const repo = activeRepoPath();
    if (!repo) return;
    setCurrentFile(relPath);
    setDirtyBuffer(false);
    try {
      const content = await scribeApi.readFile(repo, relPath);
      setEditorContent(content);
    } catch (err) {
      setEditorContent(`# ${relPath}\n`);
      setStatusMessage(`Could not read ${relPath}: ${String(err)}`);
    }
  };

  const findFirstFile = (nodes: SsgNode[]): string | null => {
    for (const n of nodes) {
      if (n.type === 'file') return n.path;
      if (n.children) {
        const nested = findFirstFile(n.children);
        if (nested) return nested;
      }
    }
    return null;
  };

  const openRepository = async (inputPath?: string) => {
    const raw = (inputPath ?? repoInput()).trim();
    if (!raw) return;
    setLoading(true);
    setStatusMessage(null);
    try {
      let localPath = raw;
      const parsed = await scribeApi.parseRepoUrl(raw);
      if (parsed.valid) {
        setStatusMessage(`Cloning ${parsed.owner}/${parsed.repo}...`);
        const cloned = await scribeApi.cloneRepo(raw);
        if (!cloned.success || !cloned.localPath) {
          setStatusMessage(cloned.error ?? 'Clone failed.');
          setLoading(false);
          return;
        }
        localPath = cloned.localPath;
      }

      setActiveRepoPath(localPath);
      setRepoInput(localPath);

      const ssg = await scribeApi.detectSsg(localPath);
      setSsgInfo(ssg);

      const tree = await scribeApi.getFileTree(localPath, ssg.contentRoots);
      setFileTree(tree);

      const st = await scribeApi.getGitStatus(localPath);
      setGitStatus(st);

      const first = findFirstFile(tree);
      if (first) {
        await openFile(first);
      } else {
        setCurrentFile(null);
        setEditorContent('');
      }
      setStatusMessage(`Opened ${ssg.type} repository`);
    } catch (err) {
      setStatusMessage(`Failed to open repository: ${String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const openSampleRepo = async (): Promise<string> => {
    setLoading(true);
    try {
      const path = await scribeApi.openSampleRepo();
      await openRepository(path);
      return path;
    } finally {
      setLoading(false);
    }
  };

  const pickLocalFolder = async () => {
    const folder = await scribeApi.pickFolder();
    if (folder) {
      await openRepository(folder);
    }
  };

  const saveActiveFile = async (): Promise<boolean> => {
    const repo = activeRepoPath();
    const file = currentFile();
    if (!repo || !file) return false;
    const ok = await scribeApi.writeFile(repo, file, editorContent());
    if (ok) {
      setDirtyBuffer(false);
      setStatusMessage(`Saved ${file}`);
      setGitStatus(await scribeApi.getGitStatus(repo));
    }
    return ok;
  };

  const publishChanges = async () => {
    const repo = activeRepoPath();
    if (!repo) return;
    await saveActiveFile();
    setStatusMessage('Publishing changes...');
    const res = await scribeApi.publishRepo(repo, 'Update content via Scribe');
    if (res.success) {
      setStatusMessage('Published to remote repository');
      setGitStatus(await scribeApi.getGitStatus(repo));
    } else {
      setStatusMessage(res.error ?? 'Publish failed (check Git remote and auth)');
    }
  };

  const handleInstallEngine = async (viewer: PreviewViewerSpec) => {
    if (!viewer.wingetId) {
      setStatusMessage(viewer.installHint ?? `Manual setup needed for ${viewer.label}`);
      return;
    }
    setStatusMessage(`Installing ${viewer.label} via winget...`);
    const res = await scribeApi.installTool(viewer.wingetId);
    setStatusMessage(res.success ? `${viewer.label} installed.` : res.error ?? `Install failed for ${viewer.label}`);
    await refreshTools();
  };

  const handleStartServer = async () => {
    const repo = activeRepoPath();
    const ssg = ssgInfo();
    if (!repo || !ssg) return;
    const res = await scribeApi.startDevServer(repo, ssg.type);
    setPreviewUrl(res.url);
    setStatusMessage(res.url ? `Dev server running at ${res.url}` : 'Using built-in native D preview');
  };

  const injectSnippet = (type: 'bold' | 'italic' | 'link' | 'code' | 'image') => {
    const spec = MARKUP_CONFIG[fileFormat()] ?? MARKUP_CONFIG.md;
    const el = editorRef;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = el.value.slice(start, end);
    const snippet = spec[type](selected);
    const next = el.value.slice(0, start) + snippet + el.value.slice(end);
    setEditorContent(next);
    setDirtyBuffer(true);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + snippet.length);
    });
  };

  // Boot & register WebMCP (document.modelContext)
  onSettled(() => {
    void (async () => {
      await refreshTools();
      const profs = await scribeApi.listProfiles();
      setProfiles(profs);
      await refreshAuth(profs);
    })();

    const cleanupMcp = registerScribeWebMcp({
      getWorkspaceSnapshot: () => ({
        repoPath: activeRepoPath(),
        ssg: ssgInfo(),
        currentFile: currentFile(),
        format: fileFormat(),
        dirty: dirtyBuffer(),
        git: gitStatus(),
      }),
      openSampleRepo,
      selectFile: openFile,
      saveActiveFile,
      requestPublish: async (message) => {
        setStatusMessage(`Agent requested publish ("${message}") — click Publish to confirm.`);
        return { status: 'awaiting_human_confirmation', requiresConfirmation: true };
      },
    });

    return () => {
      cleanupMcp();
      void scribeApi.stopDevServer();
    };
  });

  return (
    <div class="h-screen w-screen bg-background text-foreground flex flex-col overflow-hidden selection:bg-primary/30 font-sans">
      {/* Header Bar */}
      <header class="h-14 border-b border-border bg-card/80 backdrop-blur-xl flex items-center px-4 gap-3 shrink-0 z-40">
        <ScribeLogo />

        <div class="flex-1 max-w-2xl flex items-center gap-2">
          <div class="flex-1 relative">
            <SearchIcon class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
            <input
              type="text"
              placeholder="Repository URL (owner/repo) or Local Path"
              value={repoInput()}
              onInput={(e) => setRepoInput(e.currentTarget.value)}
              onKeyDown={(e) => e.key === 'Enter' && void openRepository()}
              class="w-full bg-secondary/70 hover:bg-secondary focus:bg-card border border-border focus:border-primary transition-all h-9 pl-9 pr-3 rounded-xl text-xs focus:outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={() => void pickLocalFolder()} title="Open Local Folder" class="h-9 px-3">
            <FolderOpenIcon size={14} /> Open
          </Button>
          <Button variant="default" size="sm" disabled={loading()} onClick={() => void openRepository()} class="h-9 px-3">
            {loading() ? <LoaderIcon size={14} /> : 'Go'}
          </Button>
        </div>

        <div class="flex items-center gap-2 relative ml-auto">
          <Show when={activeRepoPath()}>
            <Button variant="secondary" size="sm" onClick={() => void saveActiveFile()} disabled={!dirtyBuffer()} title="Save File">
              <SaveIcon size={13} /> Save
            </Button>
            <Button variant="default" size="sm" onClick={() => void publishChanges()} title="Commit & Push">
              <UploadCloudIcon size={13} /> Publish
            </Button>
          </Show>

          <button
            type="button"
            onClick={() => setAuthMenuOpen((v) => !v)}
            class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary border border-border hover:border-primary/40 transition-all cursor-pointer"
          >
            <Show when={isCheckingAuth()} fallback={<UserIcon size={14} class="text-primary" />}>
              <LoaderIcon size={14} class="text-primary" />
            </Show>
            <span class="text-[10px] font-bold uppercase tracking-widest text-foreground">
              {isCheckingAuth() ? 'Checking' : 'Accounts'}
            </span>
            <ChevronDownIcon size={13} class={cn('text-muted-foreground transition-transform', authMenuOpen() && 'rotate-180')} />
          </button>

          <Show when={authMenuOpen()}>
            <AuthDropdown
              profiles={profiles()}
              statuses={authStatuses()}
              onLogout={async (id) => {
                await scribeApi.logoutProvider(id);
                await refreshAuth(profiles());
              }}
              onConnect={async (id) => {
                await scribeApi.loginProvider(id);
                setStatusMessage(`Opened ${id} authentication flow...`);
                setTimeout(() => void refreshAuth(profiles()), 5000);
              }}
            />
          </Show>

          <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)} title="Settings">
            <SettingsIcon size={16} />
          </Button>
        </div>
      </header>

      {/* Main 3-Pane Workbench */}
      <main class="flex-1 flex overflow-hidden">
        {/* Left Explorer Pane */}
        <aside
          class={cn(
            'border-r border-border bg-card/50 flex flex-col transition-all duration-200 relative shrink-0',
            sidebarOpen() ? 'w-64' : 'w-0 overflow-hidden border-r-0'
          )}
        >
          <div class="px-4 py-3 flex items-center justify-between border-b border-border/60">
            <h2 class="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Explorer</h2>
            <Show when={ssgInfo()}>
              {(info) => <Badge variant="default">{info().type}</Badge>}
            </Show>
          </div>

          <div class="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
            <Show
              when={fileTree().length > 0}
              fallback={
                <div class="p-6 flex flex-col items-center justify-center gap-3 mt-10 text-center">
                  <div class="text-xs text-muted-foreground italic">No repository open</div>
                  <Button variant="outline" size="sm" onClick={() => void openSampleRepo()}>
                    Try Sample Repo
                  </Button>
                </div>
              }
            >
              <For each={fileTree()}>
                {(node) => (
                  <FileTreeNode
                    node={node}
                    selectedPath={currentFile()}
                    onSelect={(p) => void openFile(p)}
                    level={0}
                  />
                )}
              </For>
            </Show>
          </div>
        </aside>

        {/* Sidebar Collapse Handle */}
        <div class="relative w-0 z-30">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen() ? 'Hide Explorer' : 'Show Explorer'}
            class="absolute -left-3 top-14 w-6 h-6 bg-card border border-border rounded-full flex items-center justify-center shadow hover:bg-accent cursor-pointer"
          >
            <Show when={sidebarOpen()} fallback={<ChevronRightIcon size={13} />}>
              <ChevronLeftIcon size={13} />
            </Show>
          </button>
        </div>

        {/* Center Editor + Right Preview Split */}
        <div class="flex-1 flex overflow-hidden min-w-0">
          {/* Center Editor Pane */}
          <section class="flex-1 flex flex-col border-r border-border bg-background min-w-0">
            {/* File Title Bar */}
            <div class="h-11 border-b border-border flex items-center justify-between px-4 bg-card/40 shrink-0">
              <Show
                when={currentFile()}
                fallback={
                  <span class="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">
                    Workspace
                  </span>
                }
              >
                {(file) => (
                  <div class="flex items-center gap-2 min-w-0">
                    <FileTextIcon size={14} class="text-primary" />
                    <span class="text-xs font-semibold truncate text-foreground">{file()}</span>
                    <Show when={dirtyBuffer()}>
                      <span class="w-2 h-2 rounded-full bg-amber-400" title="Unsaved changes" />
                    </Show>
                  </div>
                )}
              </Show>
              <Show when={currentFile()}>
                <Badge variant="secondary">{MARKUP_CONFIG[fileFormat()]?.label ?? 'Text'}</Badge>
              </Show>
            </div>

            {/* Context-Aware Formatting Toolbar (Editor Only, Below File Title) */}
            <Show when={currentFile()}>
              <div class="h-9 border-b border-border flex items-center px-3 bg-secondary/20 gap-1 shrink-0">
                <ToolbarButton
                  icon={<BoldIcon size={13} />}
                  title={`Bold (${MARKUP_CONFIG[fileFormat()]?.label})`}
                  onClick={() => injectSnippet('bold')}
                />
                <ToolbarButton
                  icon={<ItalicIcon size={13} />}
                  title="Italic"
                  onClick={() => injectSnippet('italic')}
                />
                <div class="w-px h-3.5 bg-border mx-1" />
                <ToolbarButton
                  icon={<LinkIcon size={13} />}
                  title="Link"
                  onClick={() => injectSnippet('link')}
                />
                <ToolbarButton
                  icon={<CodeIcon size={13} />}
                  title="Inline Code"
                  onClick={() => injectSnippet('code')}
                />
                <ToolbarButton
                  icon={<ImageIcon size={13} />}
                  title="Image"
                  onClick={() => injectSnippet('image')}
                />
              </div>
            </Show>

            {/* Text Editor Surface */}
            <div class="flex-1 flex flex-col min-h-0">
              <Show
                when={currentFile()}
                fallback={
                  <div class="flex-1 flex flex-col items-center justify-center gap-4 text-muted-foreground p-8 text-center">
                    <p class="text-sm font-medium max-w-sm">
                      Open a local static-site folder, paste a GitHub URL above, or load the built-in sample repository.
                    </p>
                    <Button variant="default" onClick={() => void openSampleRepo()}>
                      Open Sample Repo
                    </Button>
                  </div>
                }
              >
                <textarea
                  ref={(el) => (editorRef = el)}
                  value={editorContent()}
                  onInput={(e) => {
                    setEditorContent(e.currentTarget.value);
                    setDirtyBuffer(true);
                  }}
                  placeholder="Start writing..."
                  spellcheck={true}
                  class="flex-1 w-full p-6 bg-transparent font-mono text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/50 outline-none resize-none"
                />
              </Show>
            </div>

            {/* Bottom Status Bar */}
            <footer class="h-7 bg-card/80 border-t border-border px-3 flex items-center justify-between text-[10px] text-muted-foreground font-semibold shrink-0">
              <div class="flex items-center gap-3 min-w-0">
                <span class="flex items-center gap-1 text-primary">
                  <GitBranchIcon size={11} /> {gitStatus().branch}
                </span>
                <span>UTF-8</span>
                <Show when={statusMessage()}>
                  {(msg) => <span class="truncate text-foreground/80">{msg()}</span>}
                </Show>
              </div>
              <div class="flex items-center gap-3 shrink-0">
                <span>Dlang + tgc</span>
                <span>{currentFile() ? (dirtyBuffer() ? 'Modified' : 'Saved') : 'Standby'}</span>
              </div>
            </footer>
          </section>

          {/* Right Live Preview & Engine Onboarding Pane */}
          <PreviewPane
            currentFile={currentFile()}
            previewUrl={previewUrl()}
            previewHtml={previewHtml()}
            format={fileFormat()}
            markupConfig={MARKUP_CONFIG}
            toolStatus={toolStatus()}
            onInstallEngine={handleInstallEngine}
            onStartServer={handleStartServer}
          />
        </div>
      </main>

      <SettingsModal
        open={settingsOpen()}
        theme={theme()}
        setTheme={setTheme}
        autoSave={autoSave()}
        setAutoSave={setAutoSave}
        profiles={profiles()}
        authStatuses={authStatuses()}
        toolStatus={toolStatus()}
        onRefreshTools={refreshTools}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
