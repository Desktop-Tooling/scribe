# Scribe Technical Specification

Scribe is a high-performance, user-friendly writing environment for static site content, built with a **native Dlang core engine (`ldc2` + `tgc` + `prohelp`)** and a **Tauri v2 + SolidJS 2.0 + solid-ui** desktop workbench.

## 1. Architecture Overview

```text
scribe/
├── dub.sdl                 # Root Dlang CLI executable (`bin/scribe`, Tgc_default + prohelp)
├── help.sdl                # Canonical OpenShellOrg CLI help schema
├── source/app.d            # CLI dispatcher
├── libs/core/              # `scribe:core` — SDL profiles, SSG detection, file tree, Git, setup, HTML preview
├── profiles/               # VCS provider definitions (`github.sdl`, `gitlab.sdl`)
├── scripts/stage-cli.mjs   # Stages native `scribe` binary + profiles into Tauri resources
├── packaging/winget/       # WinGet manifest templates for `DesktopTooling.Scribe`
└── apps/desktop/           # Tauri v2 + SolidJS 2.0 + solid-ui (`@kobalte/core` v2) + WebMCP
```

### Why Tauri v2 + SolidJS 2.0 + Dlang

We evaluated `dlang-supplemental/dew` + `dui` for the UI layer. Because Scribe requires an embedded WebView (`<iframe>`) to host live SSG dev server previews across a 320px–2560px viewport simulator, full multi-line text editing with selection wrapping/IME/clipboard, and cross-platform packaging including macOS arm64, Scribe pairs a **native Dlang backend** (`tgc` thread-local GC) with a **Tauri v2 + SolidJS 2.0 + solid-ui** desktop shell.

## 2. Core 3-Pane Workspace

1. **Left Pane (Explorer)**:
   - Content-aware file tree filtered around detected SSG content roots.
   - One-click **Try Sample Repo** with `.md`, `.adoc`, and `.cmk` files.
2. **Center Pane (Editor)**:
   - Real file load/save with auto-save toggle and unsaved indicator.
   - Context-aware formatting toolbar below the filename title (Markdown, AsciiDoc, CentrMark, Org-mode, ReStructuredText, Textile, WikiText).
3. **Right Pane (Live Preview & Engine Onboarding)**:
   - Responsive viewport width slider (320px–2560px) with automatic proportional scaling.
   - Instant native Dlang HTML preview plus optional SSG dev server iframe.
   - Educational **Install Preview Engines** view explaining differences between format-applicable tools (Hugo vs Jekyll, Asciidoctor vs Antora, CentrMark vs Pandoc) with one-click installation.

## 3. Native Dlang CLI & Tauri Command Bridge

The Tauri Rust shell (`apps/desktop/src-tauri/src/lib.rs`) invokes the bundled `scribe` D binary with `CREATE_NO_WINDOW` on Windows and exposes typed commands:

| Tauri Command | Dlang CLI Subcommand | Description |
| :--- | :--- | :--- |
| `setup_check_tools` | `scribe doctor --json` | Probes Git, gh, glab, winget, Hugo, Pandoc, Antora, Asciidoctor, Jekyll, CentrMark |
| `setup_get_tool_path` | `scribe tool-path <cmd> --json` | Resolves executable path on PATH |
| `setup_install_tool` | `scribe install-tool <id> --json` | Installs an allow-listed package via `winget` |
| `setup_sample_repo` | `scribe sample --json` | Creates or locates the sample repository |
| `repo_list_profiles` | `scribe profiles --json` | Parses `profiles/*.sdl` |
| `repo_parse` | `scribe parse-url <url> --json` | Parses HTTPS, SSH, or `owner/repo` shorthand |
| `repo_clone` | `scribe clone <url> --json` | Clones via `gh` or `git` |
| `repo_status` | `scribe status <dir> --json` | Returns active branch and working tree status |
| `repo_publish` | `scribe publish <dir> --message <msg> --json` | Stages, commits, and pushes changes |
| `repo_check_auth` / `repo_logout` / `setup_auth_login` | `scribe auth <check\|logout\|login> <id>` | Manages GitHub/GitLab CLI authentication |
| `ssg_detect` | `scribe detect <dir> --json` | Detects SSG type and content roots |
| `fs_tree` / `fs_read_file` / `fs_write_file` | `scribe tree` / `read` / `write` | Safe repo-scoped file operations |
| `preview_render` | `scribe preview --stdin --json` | Native Dlang HTML renderer |
| `dev_start` / `dev_stop` | Managed in Rust | Spawns and cleans up local SSG dev servers |
