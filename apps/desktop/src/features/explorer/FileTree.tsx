import { createSignal, For, Show } from 'solid-js';
import { ChevronDownIcon, ChevronRightIcon, FileTextIcon, FolderIcon } from '../../components/ui/icons';
import { cn } from '../../lib/utils';
import type { SsgNode } from '../../lib/tauri';

export function FileTreeNode(props: {
  node: SsgNode;
  selectedPath: string | null;
  onSelect: (p: string) => void;
  level: number;
}) {
  const [open, setOpen] = createSignal(
    props.level === 0 || props.node.path === 'content' || props.node.path === 'docs'
  );
  const isActive = () => props.selectedPath === props.node.path;

  return (
    <div>
      <button
        type="button"
        onClick={() => (props.node.type === 'directory' ? setOpen((v) => !v) : props.onSelect(props.node.path))}
        class={cn(
          'w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors cursor-pointer',
          isActive()
            ? 'bg-primary/20 text-primary'
            : 'hover:bg-accent/60 text-muted-foreground hover:text-foreground'
        )}
        style={{ 'padding-left': `${props.level * 14 + 8}px` }}
      >
        <span class="w-4 h-4 flex items-center justify-center shrink-0">
          <Show when={props.node.type === 'directory'}>
            <Show when={open()} fallback={<ChevronRightIcon size={13} class="opacity-50" />}>
              <ChevronDownIcon size={13} class="opacity-50" />
            </Show>
          </Show>
        </span>
        <Show
          when={props.node.type === 'directory'}
          fallback={<FileTextIcon size={14} class={isActive() ? 'text-primary' : 'opacity-60'} />}
        >
          <FolderIcon size={14} class={isActive() ? 'text-primary' : 'text-primary/60'} />
        </Show>
        <span class={cn('text-xs truncate', isActive() ? 'font-bold' : 'font-medium')}>
          {props.node.name}
        </span>
      </button>

      <Show when={props.node.type === 'directory' && open() && (props.node.children?.length ?? 0) > 0}>
        <div class="mt-0.5">
          <For each={props.node.children ?? []}>
            {(child) => (
              <FileTreeNode
                node={child}
                selectedPath={props.selectedPath}
                onSelect={props.onSelect}
                level={props.level + 1}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
