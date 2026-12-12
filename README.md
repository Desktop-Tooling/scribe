<a id="readme-top"></a>
<div align="center">
  <a href="https://github.com/Desktop-Tooling/scribe/graphs/contributors"><img src="https://img.shields.io/github/contributors/Desktop-Tooling/scribe.svg?style=for-the-badge" alt="Contributors"></a>
  <a href="https://github.com/Desktop-Tooling/scribe/network/members"><img src="https://img.shields.io/github/forks/Desktop-Tooling/scribe.svg?style=for-the-badge" alt="Forks"></a>
  <a href="https://github.com/Desktop-Tooling/scribe/stargazers"><img src="https://img.shields.io/github/stars/Desktop-Tooling/scribe.svg?style=for-the-badge" alt="Stargazers"></a>
  <a href="https://github.com/Desktop-Tooling/scribe/issues"><img src="https://img.shields.io/github/issues/Desktop-Tooling/scribe.svg?style=for-the-badge" alt="Issues"></a>
  <a href="https://github.com/Desktop-Tooling/scribe/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Desktop-Tooling/scribe.svg?style=for-the-badge" alt="License"></a>

  <h1>Scribe — Write. Publish. Done.</h1>
  <p>Technical writing workbench for static site repos — powered by native Dlang (LDC2 + tgc) and a Tauri v2 + SolidJS 2.0 + solid-ui desktop app.</p>
  <p>
    <a href="https://desktop-tooling.github.io/scribe/"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/Desktop-Tooling/scribe/issues">Report Bug</a>
    &middot;
    <a href="https://github.com/Desktop-Tooling/scribe/issues">Request Feature</a>
  </p>
</div>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li><a href="#features">Features</a></li>
    <li><a href="#getting-started">Getting Started</a></li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
  </ol>
</details>

## About The Project

Scribe is a fast, approachable technical writing workbench for editing static site content (Markdown, AsciiDoc, CentrMark, Org-mode, ReStructuredText, Textile, and WikiText) without needing to memorize Git or static site generator commands.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* **Native Engine & CLI** — [![Dlang][Dlang.org]][Dlang-url] (LDC2 + [`tgc`](https://code.dlang.org/packages/tgc) thread-local GC + [`prohelp`](https://code.dlang.org/packages/prohelp))
* **Desktop Shell** — [![Tauri][Tauri.app]][Tauri-url] v2
* **UI Workbench** — [![SolidJS][SolidJS.com]][SolidJS-url] 2.0 + solid-ui (`@kobalte/core` v2 + Tailwind v4)
* **Docs** — Antora manual published to GitHub Pages

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Features

* **Multi-Format Authoring**: Context-aware formatting toolbar for Markdown, AsciiDoc, CentrMark, Org-mode, ReStructuredText, Textile, and WikiText.
* **Responsive Live Preview**: Instant native Dlang HTML preview plus SSG dev-server preview across a 320px–2560px viewport simulator, paired with an educational **Install Preview Engines** onboarding flow.
* **Zero-Terminal Publishing**: Auto-detects Hugo, Jekyll, MkDocs, Docusaurus, Astro, Starlight, Antora, VitePress, Eleventy, Next.js, and CentrMark repos; saves locally and commits/pushes to GitHub or GitLab.
* **Dual Desktop + CLI**: Ships both the desktop installer and the standalone `scribe` CLI (`scribe --help` for progressive help).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting Started

### Install on Windows (WinGet)

```powershell
winget install DesktopTooling.Scribe
```

Or download the latest NSIS setup (`.exe`), MSI installer (`.msi`), Linux (`.AppImage`/`.deb`/`.rpm`), macOS (`.dmg`), or standalone CLI archive from the [Releases](https://github.com/Desktop-Tooling/scribe/releases) page.

### Build from Source

```powershell
# 1. Test and build the native Dlang core engine (LDC2 + tgc)
dub test :core --compiler=ldc2
dub build --compiler=ldc2 --build=release

# 2. Build or run the Tauri v2 + SolidJS 2.0 desktop app
cd apps/desktop
pnpm install
pnpm tauri dev
# Or build native installers:
pnpm tauri build
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Usage

### CLI

```powershell
# Progressive help (via prohelp)
scribe --help

# Inspect installed Git, CLI, and preview engine tools
scribe doctor --json

# Detect static site generator and content roots
scribe detect ./my-site --json

# Render a document to HTML preview
scribe preview ./docs/index.adoc --json
```

### Changelog & Documentation

* [Changelog](docs/modules/ROOT/pages/CHANGELOG.adoc) ([published](https://desktop-tooling.github.io/scribe/docs/CHANGELOG.html))
* [Scribe Documentation](https://desktop-tooling.github.io/scribe/docs/)
* [OAuth and API access](docs/modules/ROOT/pages/oauth-setup.adoc) (configure custom VCS providers in `profiles/*.sdl`)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contributing

Contributions are welcome. Open an issue to discuss larger changes before submitting a pull request.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## License

Scribe is licensed under the **AGPL-3.0-or-later**. See [LICENSE](LICENSE).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contact

Desktop-Tooling — [https://github.com/Desktop-Tooling/scribe](https://github.com/Desktop-Tooling/scribe)

Site: [https://desktop-tooling.github.io/scribe/](https://desktop-tooling.github.io/scribe/)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[Dlang.org]: https://img.shields.io/badge/Dlang-B03931?style=for-the-badge&logo=d&logoColor=white
[Dlang-url]: https://dlang.org/
[Tauri.app]: https://img.shields.io/badge/Tauri_v2-24C8D8?style=for-the-badge&logo=tauri&logoColor=black
[Tauri-url]: https://v2.tauri.app/
[SolidJS.com]: https://img.shields.io/badge/SolidJS_2-2C4F7C?style=for-the-badge&logo=solid&logoColor=white
[SolidJS-url]: https://www.solidjs.com/
