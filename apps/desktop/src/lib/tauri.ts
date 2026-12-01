import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';

export interface ToolStatus {
  git: boolean;
  gh: boolean;
  glab: boolean;
  winget: boolean;
  hugo: boolean;
  pandoc: boolean;
  antora: boolean;
  asciidoctor: boolean;
  jekyll: boolean;
  centrmark: boolean;
}

export interface VcsProfile {
  id: string;
  name: string;
  host: string;
  binary: string;
  authUrl?: string;
  tokenUrl?: string;
  apiUrl?: string;
  helpUrl?: string;
  setupGuide?: string;
}

export interface AuthStatus {
  authenticated: boolean;
  username?: string;
  error?: string;
}

export interface SsgInfo {
  type: string;
  contentRoots: string[];
  configHints: string[];
}

export interface SsgNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  isContent: boolean;
  children?: SsgNode[];
}

export interface GitStatus {
  isGitRepo: boolean;
  dirty: boolean;
  branch: string;
  changedCount: number;
}

export interface PreviewOutput {
  html: string;
  format: string;
  engine: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function safeInvoke<T>(cmd: string, args?: Record<string, unknown>, fallback?: () => T): Promise<T> {
  if (isTauriRuntime()) {
    return invoke<T>(cmd, args);
  }
  if (fallback) {
    return fallback();
  }
  throw new Error(`Tauri runtime unavailable for command: ${cmd}`);
}

export const scribeApi = {
  checkTools: () =>
    safeInvoke<ToolStatus>('setup_check_tools', undefined, () => ({
      git: true,
      gh: true,
      glab: false,
      winget: true,
      hugo: false,
      pandoc: false,
      antora: false,
      asciidoctor: false,
      jekyll: false,
      centrmark: false,
    })),

  getToolPath: (cmd: string) =>
    safeInvoke<string>('setup_get_tool_path', { cmd }, () => `/usr/bin/${cmd}`),

  installTool: (id: string) =>
    safeInvoke<{ success: boolean; id: string; output?: string; error?: string }>(
      'setup_install_tool',
      { id },
      () => ({ success: false, id, error: 'Install requires desktop runtime' })
    ),

  openSampleRepo: () =>
    safeInvoke<string>('setup_sample_repo', undefined, () => 'sample-content'),

  pickFolder: async (): Promise<string | null> => {
    if (!isTauriRuntime()) return null;
    const selected = await open({ directory: true, multiple: false, title: 'Open Static Site Repository' });
    return typeof selected === 'string' ? selected : null;
  },

  listProfiles: () =>
    safeInvoke<VcsProfile[]>('repo_list_profiles', undefined, () => [
      { id: 'github', name: 'GitHub', host: 'github.com', binary: 'git' },
      { id: 'gitlab', name: 'GitLab', host: 'gitlab.com', binary: 'git' },
    ]),

  parseRepoUrl: (url: string) =>
    safeInvoke<{ owner: string; repo: string; host: string; valid: boolean }>(
      'repo_parse',
      { url },
      () => ({ owner: '', repo: '', host: 'github.com', valid: false })
    ),

  cloneRepo: (url: string, dir?: string) =>
    safeInvoke<{ success: boolean; localPath?: string; error?: string }>(
      'repo_clone',
      { url, dir: dir ?? null },
      () => ({ success: false, error: 'Clone requires desktop runtime' })
    ),

  getGitStatus: (dir: string) =>
    safeInvoke<GitStatus>('repo_status', { dir }, () => ({
      isGitRepo: true,
      dirty: false,
      branch: 'main',
      changedCount: 0,
    })),

  publishRepo: (dir: string, message: string) =>
    safeInvoke<{ success: boolean; error?: string }>(
      'repo_publish',
      { dir, message },
      () => ({ success: false, error: 'Publish requires desktop runtime' })
    ),

  checkAuth: (providerId: string) =>
    safeInvoke<AuthStatus>('repo_check_auth', { providerId }, () => ({
      authenticated: false,
    })),

  loginProvider: (providerId: string) =>
    safeInvoke<boolean>('setup_auth_login', { providerId }, () => false),

  logoutProvider: (providerId: string) =>
    safeInvoke<boolean>('repo_logout', { providerId }, () => false),

  detectSsg: (dir: string) =>
    safeInvoke<SsgInfo>('ssg_detect', { dir }, () => ({
      type: 'MDX',
      contentRoots: ['docs'],
      configHints: [],
    })),

  getFileTree: (dir: string, roots: string[]) =>
    safeInvoke<SsgNode[]>('fs_tree', { dir, roots }, () => [
      {
        name: 'docs',
        path: 'docs',
        type: 'directory',
        isContent: false,
        children: [
          { name: 'index.md', path: 'docs/index.md', type: 'file', isContent: true },
          { name: 'features.adoc', path: 'docs/features.adoc', type: 'file', isContent: true },
          { name: 'notes.cmk', path: 'docs/notes.cmk', type: 'file', isContent: true },
        ],
      },
    ]),

  readFile: (dir: string, relPath: string) =>
    safeInvoke<string>(
      'fs_read_file',
      { dir, relPath },
      () => `# ${relPath}\n\nBrowser preview fallback for **${relPath}**.`
    ),

  writeFile: (dir: string, relPath: string, content: string) =>
    safeInvoke<boolean>('fs_write_file', { dir, relPath, content }, () => true),

  renderPreview: (content: string, format: string, theme: 'dark' | 'light') =>
    safeInvoke<PreviewOutput>('preview_render', { content, format, theme }, () => ({
      html: `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:2rem;background:${theme === 'dark' ? '#0b1120' : '#fff'};color:${theme === 'dark' ? '#e2e8f0' : '#0f172a'}"><pre>${content.replace(/</g, '&lt;')}</pre></body></html>`,
      format,
      engine: 'browser-fallback',
    })),

  startDevServer: (dir: string, ssgType: string) =>
    safeInvoke<{ url: string | null; mode: string }>(
      'dev_start',
      { dir, ssgType },
      () => ({ url: null, mode: 'native' })
    ),

  stopDevServer: () => safeInvoke<boolean>('dev_stop', undefined, () => true),
};
