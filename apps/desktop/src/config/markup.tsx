import type { JSX } from '@solidjs/web';
import { CoffeeIcon, CpuIcon, FlameIcon, LayoutIcon, TerminalIcon, ZapIcon } from '../components/ui/icons';
import type { ToolStatus } from '../lib/tauri';

export interface PreviewViewerSpec {
  id: string;
  label: string;
  toolKey?: keyof ToolStatus;
  wingetId?: string;
  installHint?: string;
  icon: () => JSX.Element;
  description: string;
}

export interface MarkupSpec {
  label: string;
  bold: (s: string) => string;
  italic: (s: string) => string;
  link: (s: string) => string;
  code: (s: string) => string;
  image: (s: string) => string;
  viewers: PreviewViewerSpec[];
}

export const MARKUP_CONFIG: Record<string, MarkupSpec> = {
  md: {
    label: 'Markdown',
    bold: (s) => `**${s || 'bold'}**`,
    italic: (s) => `_${s || 'italic'}_`,
    link: (s) => `[${s || 'link'}](url)`,
    code: (s) => `\`${s || 'code'}\``,
    image: (s) => `![${s || 'caption'}](url)`,
    viewers: [
      {
        id: 'hugo',
        label: 'Hugo',
        toolKey: 'hugo',
        wingetId: 'Hugo.Hugo.Extended',
        icon: () => <LayoutIcon size={16} />,
        description: 'Ultra-fast Go static site generator. Ideal for Markdown sites with instant hot-rebuilds and zero runtime dependencies.',
      },
      {
        id: 'jekyll',
        label: 'Jekyll',
        toolKey: 'jekyll',
        wingetId: 'RubyInstallerTeam.RubyWithDevKit.3.3',
        installHint: 'Installs Ruby; then run `gem install jekyll bundler`.',
        icon: () => <FlameIcon size={16} />,
        description: 'Classic Ruby generator native to GitHub Pages. Great for traditional Markdown blogs and Liquid templates.',
      },
      {
        id: 'pandoc',
        label: 'Pandoc (Live)',
        toolKey: 'pandoc',
        wingetId: 'JohnMacFarlane.Pandoc',
        icon: () => <TerminalIcon size={16} />,
        description: 'Universal document converter for accurate HTML previews across Markdown, Org, RST, Textile, and WikiText without a full SSG.',
      },
    ],
  },
  adoc: {
    label: 'AsciiDoc',
    bold: (s) => `*${s || 'bold'}*`,
    italic: (s) => `_${s || 'italic'}_`,
    link: (s) => `link:url[${s || 'link'}]`,
    code: (s) => `\`${s || 'code'}\``,
    image: (s) => `image::url[${s || 'caption'}]`,
    viewers: [
      {
        id: 'asciidoctor',
        label: 'Asciidoctor',
        toolKey: 'asciidoctor',
        wingetId: 'RubyInstallerTeam.RubyWithDevKit.3.3',
        installHint: 'Installs Ruby; then run `gem install asciidoctor`.',
        icon: () => <CoffeeIcon size={16} />,
        description: 'Single-document AsciiDoc processor with complete attribute, admonition, and include support.',
      },
      {
        id: 'antora',
        label: 'Antora',
        toolKey: 'antora',
        wingetId: 'OpenJS.NodeJS.LTS',
        installHint: 'Installs Node.js LTS; Antora runs via `pnpm dlx antora`.',
        icon: () => <ZapIcon size={16} />,
        description: 'Multi-repo, versioned documentation site generator built on AsciiDoc. Designed for componentized docs hubs.',
      },
    ],
  },
  cmk: {
    label: 'CentrMark',
    bold: (s) => `*${s || 'bold'}*`,
    italic: (s) => `_${s || 'italic'}_`,
    link: (s) => `[${s || 'link'}](url)`,
    code: (s) => `\`${s || 'code'}\``,
    image: (s) => `![${s || 'caption'}](url)`,
    viewers: [
      {
        id: 'centrmark',
        label: 'CentrMark Engine',
        toolKey: 'centrmark',
        installHint: 'Build or install `centrmark` from dev-centr/centrmark.',
        icon: () => <CpuIcon size={16} />,
        description: 'Native renderer for the dev-centr CentrMark specification with structured directives and semantic blocks.',
      },
      {
        id: 'pandoc',
        label: 'Pandoc (Live)',
        toolKey: 'pandoc',
        wingetId: 'JohnMacFarlane.Pandoc',
        icon: () => <TerminalIcon size={16} />,
        description: 'Universal converter fallback for exporting or previewing CentrMark documents.',
      },
    ],
  },
  org: {
    label: 'Org-mode',
    bold: (s) => `*${s || 'bold'}*`,
    italic: (s) => `/${s || 'italic'}/`,
    link: (s) => `[[url][${s || 'link'}]]`,
    code: (s) => `~${s || 'code'}~`,
    image: () => `[[url]]`,
    viewers: [
      {
        id: 'pandoc',
        label: 'Pandoc Render',
        toolKey: 'pandoc',
        wingetId: 'JohnMacFarlane.Pandoc',
        icon: () => <TerminalIcon size={16} />,
        description: 'Converts Org-mode headings, tables, and links into live HTML inside Scribe.',
      },
    ],
  },
  rst: {
    label: 'ReStructuredText',
    bold: (s) => `**${s || 'bold'}**`,
    italic: (s) => `*${s || 'italic'}*`,
    link: (s) => `\`${s || 'link'} <url>\`_`,
    code: (s) => `\`\`${s || 'code'}\`\``,
    image: (s) => `.. image:: url\n   :alt: ${s || 'caption'}`,
    viewers: [
      {
        id: 'pandoc',
        label: 'Pandoc Render',
        toolKey: 'pandoc',
        wingetId: 'JohnMacFarlane.Pandoc',
        icon: () => <TerminalIcon size={16} />,
        description: 'Converts ReStructuredText documentation into clean HTML previews.',
      },
    ],
  },
  textile: {
    label: 'Textile',
    bold: (s) => `*${s || 'bold'}*`,
    italic: (s) => `_${s || 'italic'}_`,
    link: (s) => `"${s || 'link'}":url`,
    code: (s) => `@${s || 'code'}@`,
    image: (s) => `!url(${s || 'caption'})!`,
    viewers: [
      {
        id: 'pandoc',
        label: 'Pandoc Render',
        toolKey: 'pandoc',
        wingetId: 'JohnMacFarlane.Pandoc',
        icon: () => <TerminalIcon size={16} />,
        description: 'Converts Textile markup into HTML for responsive viewport inspection.',
      },
    ],
  },
  wiki: {
    label: 'WikiText',
    bold: (s) => `'''${s || 'bold'}'''`,
    italic: (s) => `''${s || 'italic'}''`,
    link: (s) => `[url ${s || 'link'}]`,
    code: (s) => `<code>${s || 'code'}</code>`,
    image: (s) => `[[File:url|thumb|${s || 'caption'}]]`,
    viewers: [
      {
        id: 'pandoc',
        label: 'Pandoc Render',
        toolKey: 'pandoc',
        wingetId: 'JohnMacFarlane.Pandoc',
        icon: () => <TerminalIcon size={16} />,
        description: 'Converts MediaWiki / WikiText syntax into live browser previews.',
      },
    ],
  },
};
