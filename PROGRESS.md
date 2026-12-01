# scribe — Progress Log

## Roadmap

- [x] Phase 1: Rebranding & Repository Setup
- [x] Phase 2: Core Refactor (SDLang Profiles, Binary Probing)
- [x] Phase 3: OAuth browser flow & Direct API Client
- [x] Phase 4: Scribe Setup Dialog (Dynamic profiles & UI Overhaul)
- [x] Phase 5: Native Dlang (`ldc2` + `tgc` + `prohelp`) Core Engine + Tauri v2 + SolidJS 2.0 + solid-ui Desktop Workbench
- [x] Phase 6: Automated Cross-Platform Installers & WinGet CI (`Desktop-Tooling/scribe`)

## Task Log

- [x] 2026-04-06: Renamed project from **Syndrome** to **Scribe**.
- [x] 2026-04-06: Updated UI terminology to non-technical language (**Publish**, **Open Site**, **Site Address**, etc.).
- [x] 2026-04-06: Created **SDLang Profile System** for dynamic VCS support.
- [x] 2026-04-06: Added **Binary Probing** for VCS (Git).
- [x] 2026-04-06: Created **OAuth Setup Guide** for end-users.
- [x] 2026-04-10: Rebuilt 3-pane UI with SolidJS + solid-ui and responsive preview simulator.
- [x] 2026-12-01: Transferred repository to **Desktop-Tooling/scribe** to align with desktop tooling apps and inherit org-level `WINGET_TOKEN`.
- [x] 2026-12-01: Migrated backend to native **Dlang (LDC2 + `tgc` + `prohelp`)** CLI and `scribe:core` library.
- [x] 2026-12-01: Migrated desktop shell from Electron to **Tauri v2 + SolidJS 2.0 + solid-ui (`@kobalte/core` v2)** with WebMCP (`document.modelContext`), NSIS/MSI installers, and automated WinGet CI.
