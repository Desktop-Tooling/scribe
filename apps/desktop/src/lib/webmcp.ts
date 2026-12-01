// Mandatory Web Band A baseline: feature-detected WebMCP (document.modelContext)
// Registers read-only workspace inspection tools and human-gated actions.

interface WebMcpToolSpec {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface ModelContextLike {
  registerTool?: (tool: WebMcpToolSpec) => void;
  unregisterTool?: (name: string) => void;
}

export interface ScribeWebMcpHandlers {
  getWorkspaceSnapshot: () => Record<string, unknown>;
  openSampleRepo: () => Promise<string>;
  selectFile: (relPath: string) => Promise<void>;
  saveActiveFile: () => Promise<boolean>;
  requestPublish: (message: string) => Promise<{ status: string; requiresConfirmation: boolean }>;
}

export function registerScribeWebMcp(handlers: ScribeWebMcpHandlers): () => void {
  if (typeof document === 'undefined') return () => {};
  const ctx = (document as unknown as { modelContext?: ModelContextLike }).modelContext;
  if (!ctx || typeof ctx.registerTool !== 'function') {
    return () => {};
  }

  const tools: WebMcpToolSpec[] = [
    {
      name: 'scribe_get_workspace',
      description: 'Inspect the currently open Scribe repository, SSG type, active file, and Git status.',
      execute: () => handlers.getWorkspaceSnapshot(),
    },
    {
      name: 'scribe_open_sample_repo',
      description: 'Open Scribe built-in sample repository with Markdown, AsciiDoc, and CentrMark files.',
      execute: async () => ({ path: await handlers.openSampleRepo(), source: 'agent' }),
    },
    {
      name: 'scribe_select_file',
      description: 'Open a content file from the active repository in the Scribe editor.',
      inputSchema: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Repository-relative file path' } },
        required: ['path'],
      },
      execute: async (input) => {
        const path = typeof input.path === 'string' ? input.path : '';
        if (!path) throw new Error('Missing required path');
        await handlers.selectFile(path);
        return { opened: path, source: 'agent' };
      },
    },
    {
      name: 'scribe_save_file',
      description: 'Save the currently edited buffer to disk inside the active repository.',
      execute: async () => ({ saved: await handlers.saveActiveFile(), source: 'agent' }),
    },
    {
      name: 'scribe_publish_changes',
      description: 'Request publishing committed changes to the remote Git repository (requires explicit human confirmation).',
      inputSchema: {
        type: 'object',
        properties: { message: { type: 'string', description: 'Proposed Git commit message' } },
        required: ['message'],
      },
      execute: async (input) => {
        const message = typeof input.message === 'string' ? input.message : 'Update content via Scribe';
        return handlers.requestPublish(message);
      },
    },
  ];

  for (const tool of tools) {
    try {
      ctx.registerTool(tool);
    } catch {
      // Ignore duplicate registration or unsupported host shape
    }
  }

  return () => {
    if (typeof ctx.unregisterTool === 'function') {
      for (const tool of tools) {
        try {
          ctx.unregisterTool(tool.name);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  };
}
