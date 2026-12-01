import { ThemeToggle } from "./color-mode";

const docsHref = `${import.meta.env.BASE_URL}docs/`;

export default function App() {
  return (
    <div class="scribe-shell arch-surface">
      <div class="page">
        <div class="site-bar">
          <span class="site-mark" aria-hidden="true" />
          <ThemeToggle />
        </div>

        <header class="hero">
          <h1 class="title">
            <span class="title-word">
              <span class="title-cap">S</span>
              <span class="title-tail">cribe</span>
            </span>
          </h1>
          <p class="tagline">Edit static site content from GitHub — no terminal required.</p>
          <p class="sub">
            Paste a repo URL, click to install tools once, then edit Markdown, AsciiDoc, and CentrMark in a tree. Save locally, push when
            ready.
          </p>
          <div class="ctas">
            <a href="https://github.com/Desktop-Tooling/scribe" class="btn btn-primary" target="_blank" rel="noopener noreferrer">
              View on GitHub
            </a>
            <a href={docsHref} class="btn btn-secondary">
              Docs
            </a>
          </div>
        </header>

        <section class="about">
          <h2>Why Scribe?</h2>
          <p>
            The name <strong>Scribe</strong> is the ordinary word for someone who writes and keeps content in order — not an acronym or a nod to any other product or group.
            The project began partly from wanting non-technical people to maintain documentation; early motivation included work with the Down Syndrome Association of Memphis &amp; the Mid-South on family-facing sites, but that organization does not define or sponsor the name.
            Scribe is for updating docs and static-site copy without Git or the terminal.
          </p>
        </section>

        <section class="features">
          <h2>What it does</h2>
          <ul>
            <li>Paste a GitHub repo URL and open it in one click</li>
            <li>Auto-detects Hugo, Jekyll, MkDocs, Docusaurus, Astro, Starlight, Antora, VitePress, Eleventy, CentrMark, and more</li>
            <li>Content tree (editable .md / .mdx / .adoc / .cmk) separate from layouts and config</li>
            <li>Native Dlang (LDC2 + tgc) backend with a Tauri v2 + SolidJS 2.0 + solid-ui desktop workbench</li>
            <li>Save files locally, then “Publish” to commit and push to GitHub or GitLab</li>
            <li>Onboarding installs GitHub CLI, Git, and preview engines via winget and walks you through login</li>
          </ul>
        </section>

        <footer class="footer">
          <p>
            <a href="https://github.com/Desktop-Tooling/scribe">Repository</a>
            {" · "}
            <a href={docsHref}>Documentation</a>
            {" · "}
            AGPL-3.0-or-later
          </p>
        </footer>
      </div>
    </div>
  );
}
