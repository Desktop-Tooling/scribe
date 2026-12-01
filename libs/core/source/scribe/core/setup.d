module scribe.core.setup;

import std.algorithm : canFind;
import std.file : exists, mkdirRecurse, write;
import std.json : JSONValue;
import std.path : buildPath;
import std.process : Config, environment, execute;
import std.string : splitLines, strip;

struct ToolStatus {
    bool git;
    bool gh;
    bool glab;
    bool winget;
    bool hugo;
    bool pandoc;
    bool antora;
    bool asciidoctor;
    bool jekyll;
    bool centrmark;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["git"] = git;
        j["gh"] = gh;
        j["glab"] = glab;
        j["winget"] = winget;
        j["hugo"] = hugo;
        j["pandoc"] = pandoc;
        j["antora"] = antora;
        j["asciidoctor"] = asciidoctor;
        j["jekyll"] = jekyll;
        j["centrmark"] = centrmark;
        return j;
    }
}

private bool probeCommand(string[] cmd) {
    try {
        auto r = execute(cmd, null, Config.suppressConsole);
        return r.status == 0;
    } catch (Exception) {
        return false;
    }
}

ToolStatus checkTools() {
    ToolStatus s;
    s.git = probeCommand(["git", "--version"]);
    s.gh = probeCommand(["gh", "--version"]);
    s.glab = probeCommand(["glab", "--version"]);
    version (Windows) {
        s.winget = probeCommand(["winget", "--version"]);
    }
    s.hugo = probeCommand(["hugo", "version"]);
    s.pandoc = probeCommand(["pandoc", "--version"]);
    s.antora = probeCommand(["antora", "--version"]);
    s.asciidoctor = probeCommand(["asciidoctor", "--version"]);
    s.jekyll = probeCommand(["jekyll", "--version"]);
    s.centrmark = probeCommand(["centrmark", "--version"]);
    return s;
}

string getToolPath(string cmd) {
    try {
        version (Windows) {
            auto r = execute(["where.exe", cmd], null, Config.suppressConsole);
        } else {
            auto r = execute(["which", cmd], null, Config.suppressConsole);
        }
        if (r.status == 0) {
            foreach (line; r.output.splitLines()) {
                auto t = line.strip();
                if (t.length > 0) return t;
            }
        }
    } catch (Exception) {}
    return "Not found in PATH";
}

private immutable string[] ALLOWED_WINGET_IDS = [
    "Git.Git",
    "GitHub.cli",
    "GLab.GLab",
    "Hugo.Hugo.Extended",
    "JohnMacFarlane.Pandoc",
    "RubyInstallerTeam.RubyWithDevKit.3.3",
    "OpenJS.NodeJS.LTS"
];

JSONValue installTool(string id) {
    JSONValue res = JSONValue.emptyObject;
    res["id"] = id;
    if (!ALLOWED_WINGET_IDS.canFind(id)) {
        res["success"] = false;
        res["error"] = "Unsupported package ID: " ~ id;
        return res;
    }

    version (Windows) {
        try {
            auto r = execute(
                ["winget", "install", "--id", id, "--exact", "--accept-package-agreements", "--accept-source-agreements"],
                null,
                Config.suppressConsole
            );
            res["success"] = (r.status == 0);
            res["output"] = r.output.strip();
            return res;
        } catch (Exception e) {
            res["success"] = false;
            res["error"] = e.msg;
            return res;
        }
    } else {
        res["success"] = false;
        res["error"] = "Automated winget installation is only available on Windows.";
        return res;
    }
}

string defaultSampleParentDir() {
    version (Windows) {
        auto localAppData = environment.get("LOCALAPPDATA", "");
        if (localAppData.length > 0) return buildPath(localAppData, "Scribe");
    } else {
        auto home = environment.get("HOME", "");
        if (home.length > 0) return buildPath(home, ".local", "share", "scribe");
    }
    return ".";
}

string createSampleRepo(string parentDir = null) {
    auto root = (parentDir is null || parentDir.length == 0) ? defaultSampleParentDir() : parentDir;
    auto samplePath = buildPath(root, "sample-content");
    mkdirRecurse(samplePath);
    mkdirRecurse(buildPath(samplePath, "docs"));

    auto mdPath = buildPath(samplePath, "docs", "index.md");
    if (!exists(mdPath)) {
        write(mdPath,
            "# Welcome to Scribe\n\n" ~
            "This sample repository lets you explore **Markdown**, **AsciiDoc**, and **CentrMark** editing with instant live preview.\n\n" ~
            "## Highlights\n\n" ~
            "- Native Dlang (`ldc2` + `tgc`) engine for SSG detection, file trees, Git, and rendering\n" ~
            "- Responsive 320px–2560px live preview canvas\n" ~
            "- Context-aware formatting toolbar for 7 markup formats\n\n" ~
            "```bash\n" ~
            "scribe doctor --json\n" ~
            "```\n"
        );
    }

    auto adocPath = buildPath(samplePath, "docs", "features.adoc");
    if (!exists(adocPath)) {
        write(adocPath,
            "= Scribe Technical Workbench\n" ~
            ":toc:\n\n" ~
            "== Live Preview Simulation\n\n" ~
            "Scribe lets you inspect *AsciiDoc* pages across mobile, tablet, and ultrawide viewports.\n\n" ~
            "== Native Toolchain\n\n" ~
            "Git, GitHub CLI, and preview engines (Asciidoctor, Antora, Hugo, Pandoc) integrate without leaving the editor.\n"
        );
    }

    auto cmkPath = buildPath(samplePath, "docs", "notes.cmk");
    if (!exists(cmkPath)) {
        write(cmkPath,
            "# CentrMark Sample\n\n" ~
            "Scribe supports *CentrMark* (`*.cmk`) alongside Markdown, AsciiDoc, Org-mode, ReStructuredText, Textile, and WikiText.\n\n" ~
            "- Use the formatting toolbar above the editor\n" ~
            "- Adjust the viewport slider on the right to verify responsive layout\n"
        );
    }

    if (!exists(buildPath(samplePath, ".git"))) {
        try {
            execute(["git", "init"], null, Config.suppressConsole, size_t.max, samplePath);
        } catch (Exception) {}
    }

    return samplePath;
}

unittest {
    assert(ALLOWED_WINGET_IDS.canFind("Git.Git"));
    assert(ALLOWED_WINGET_IDS.canFind("Hugo.Hugo.Extended"));
    assert(!ALLOWED_WINGET_IDS.canFind("evil;calc"));
}
