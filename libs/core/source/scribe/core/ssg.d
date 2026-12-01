module scribe.core.ssg;

import std.algorithm : canFind, sort, startsWith;
import std.array : appender;
import std.file : dirEntries, exists, isDir, isFile, readText, SpanMode, write;
import std.json : JSONValue;
import std.path : absolutePath, baseName, buildNormalizedPath, buildPath, dirSeparator, extension, relativePath;
import std.string : indexOf, replace, strip, toLower;

struct SsgInfo {
    string type = "Unknown";
    string[] contentRoots;
    string[] configHints;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["type"] = type;
        JSONValue[] roots;
        foreach (r; contentRoots) roots ~= JSONValue(r);
        j["contentRoots"] = JSONValue(roots);
        JSONValue[] hints;
        foreach (h; configHints) hints ~= JSONValue(h);
        j["configHints"] = JSONValue(hints);
        return j;
    }
}

struct SsgNode {
    string name;
    string path;
    string type; // "file" | "directory"
    bool isContent;
    SsgNode[] children;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["name"] = name;
        j["path"] = path;
        j["type"] = type;
        j["isContent"] = isContent;
        if (type == "directory") {
            JSONValue[] kids;
            foreach (c; children) kids ~= c.toJson();
            j["children"] = JSONValue(kids);
        }
        return j;
    }
}

private immutable string[] CONTENT_EXTENSIONS = [
    ".md", ".markdown", ".mdx", ".adoc", ".asciidoc",
    ".cmk", ".org", ".rst", ".textile", ".wiki", ".mediawiki", ".txt"
];

private struct SsgRule {
    string kind;
    string[] configFiles;
    string[] contentDirs;
}

private immutable SsgRule[] SSG_RULES = [
    SsgRule("Hugo", ["hugo.toml", "hugo.yaml", "hugo.yml", "config.toml", "config.yaml"], ["content"]),
    SsgRule("Jekyll", ["_config.yml", "_config.yaml", "Gemfile"], ["_posts", "_drafts", "_pages", ""]),
    SsgRule("MkDocs", ["mkdocs.yml", "mkdocs.yaml"], ["docs"]),
    SsgRule("Docusaurus", ["docusaurus.config.js", "docusaurus.config.ts", "docusaurus.config.mjs"], ["docs", "blog", "src/pages"]),
    SsgRule("Astro", ["astro.config.mjs", "astro.config.mts", "astro.config.js", "astro.config.cjs"], ["src/pages", "content", "src/content/docs"]),
    SsgRule("Antora", ["antora.yml", "antora.yaml", "antora-playbook.yml"], ["modules", "docs/modules"]),
    SsgRule("Eleventy", ["eleventy.config.js", "eleventy.config.cjs", "eleventy.config.mjs", ".eleventy.js"], ["src", "input", "content", "pages", ""]),
    SsgRule("Next.js", ["next.config.js", "next.config.mjs", "next.config.ts"], ["pages", "src/pages", "app", "src/app", "content"]),
    SsgRule("CentrMark", ["centrmark.sdl", "centrmark.kdl"], ["docs", "content", ""])
];

SsgInfo detectSsg(string repoRoot) {
    SsgInfo info;
    if (!exists(repoRoot) || !isDir(repoRoot)) {
        return info;
    }

    string[] rootEntries;
    foreach (entry; dirEntries(repoRoot, SpanMode.shallow)) {
        rootEntries ~= entry.name.baseName();
    }

    string[] rootsToTry;
    foreach (rule; SSG_RULES) {
        bool matched = false;
        foreach (cfg; rule.configFiles) {
            if (rootEntries.canFind(cfg)) {
                info.type = rule.kind;
                info.configHints ~= cfg;
                rootsToTry = rule.contentDirs.dup;
                matched = true;
                break;
            }
        }
        if (matched) break;
    }

    // Special case: Astro + Starlight
    if (info.type == "Astro" && exists(buildPath(repoRoot, "src", "content", "docs"))) {
        info.type = "Starlight";
        rootsToTry = ["src/content/docs", "src/content/config"];
    }

    // Special case: VitePress
    if (info.type == "Unknown") {
        if (exists(buildPath(repoRoot, ".vitepress")) || exists(buildPath(repoRoot, "docs", ".vitepress"))) {
            info.type = "VitePress";
            rootsToTry = ["docs"];
        }
    }

    if (rootsToTry.length == 0) {
        rootsToTry = ["content", "docs", "src/content", "src/pages", "pages", "blog", ""];
    }

    foreach (dir; rootsToTry) {
        auto fullPath = dir.length == 0 ? repoRoot : buildPath(repoRoot, dir);
        if (exists(fullPath) && isDir(fullPath)) {
            info.contentRoots ~= dir;
            if (info.type == "Unknown" && dir.length > 0) {
                info.type = "MDX";
            }
        }
    }

    return info;
}

bool isContentFile(string fileName) {
    auto ext = fileName.extension().toLower();
    return CONTENT_EXTENSIONS.canFind(ext);
}

private bool shouldSkipEntry(string name) {
    if (name.length == 0 || name[0] == '.') return true;
    switch (name) {
        case "node_modules":
        case "dist":
        case "dist-electron":
        case "dist-package":
        case "target":
        case "bin":
        case ".git":
        case "__pycache__":
            return true;
        default:
            return false;
    }
}

private string normalizeSlash(string p) {
    return p.replace("\\", "/");
}

SsgNode[] getFileTree(string repoRoot, string[] contentRoots, string currentDir = null, int maxDepth = 8) {
    if (currentDir is null) currentDir = repoRoot;
    if (maxDepth <= 0 || !exists(currentDir) || !isDir(currentDir)) return [];

    auto normBase = buildNormalizedPath(absolutePath(repoRoot));
    SsgNode[] nodes;

    foreach (entry; dirEntries(currentDir, SpanMode.shallow)) {
        auto name = entry.name.baseName();
        if (shouldSkipEntry(name)) continue;

        auto normEntry = buildNormalizedPath(absolutePath(entry.name));
        auto rel = normalizeSlash(relativePath(normEntry, normBase));

        bool isUnderContentRoot = contentRoots.length == 0;
        foreach (root; contentRoots) {
            auto r = normalizeSlash(root);
            if (r.length == 0 || rel == r || rel.startsWith(r ~ "/") || r.startsWith(rel ~ "/")) {
                isUnderContentRoot = true;
                break;
            }
        }

        if (entry.isDir) {
            auto children = getFileTree(repoRoot, contentRoots, entry.name, maxDepth - 1);
            if (children.length > 0 || isUnderContentRoot) {
                nodes ~= SsgNode(name, rel, "directory", false, children);
            }
        } else if (entry.isFile) {
            auto content = isContentFile(name);
            if (content || !isUnderContentRoot) {
                nodes ~= SsgNode(name, rel, "file", content, null);
            }
        }
    }

    nodes.sort!((a, b) {
        if (a.type != b.type) return a.type == "directory";
        return a.name.toLower() < b.name.toLower();
    });

    return nodes;
}

string resolveSafeRepoPath(string repoRoot, string relPath) {
    auto baseAbs = buildNormalizedPath(absolutePath(repoRoot));
    auto targetAbs = buildNormalizedPath(absolutePath(buildPath(baseAbs, relPath)));
    auto baseNorm = normalizeSlash(baseAbs).toLower();
    auto targetNorm = normalizeSlash(targetAbs).toLower();
    if (targetNorm != baseNorm && !targetNorm.startsWith(baseNorm ~ "/")) {
        throw new Exception("Path escapes repository root: " ~ relPath);
    }
    return targetAbs;
}

string readRepoFile(string repoRoot, string relPath) {
    auto safePath = resolveSafeRepoPath(repoRoot, relPath);
    if (!exists(safePath) || !isFile(safePath)) {
        throw new Exception("File not found: " ~ relPath);
    }
    return readText(safePath);
}

void writeRepoFile(string repoRoot, string relPath, string content) {
    auto safePath = resolveSafeRepoPath(repoRoot, relPath);
    write(safePath, content);
}

bool writeMkDocsNav(string repoRoot) {
    auto info = detectSsg(repoRoot);
    if (info.type != "MkDocs") return false;

    auto tree = getFileTree(repoRoot, info.contentRoots);
    auto configPath = buildPath(repoRoot, "mkdocs.yml");
    string content = exists(configPath) ? readText(configPath) : "site_name: My Scribe Site\n";

    auto sb = appender!string();
    sb.put("nav:\n");
    void appendNodes(const SsgNode[] list, int indent) {
        foreach (n; list) {
            foreach (_; 0 .. indent) sb.put(' ');
            auto label = n.name.replace("\"", "\\\"");
            if (n.type == "directory" && n.children.length > 0) {
                sb.put("- \"" ~ label ~ "\":\n");
                appendNodes(n.children, indent + 2);
            } else if (n.type == "file" && n.isContent) {
                sb.put("- \"" ~ label ~ "\": \"" ~ n.path.replace("\"", "\\\"") ~ "\"\n");
            }
        }
    }
    appendNodes(tree, 2);

    auto navIdx = content.indexOf("\nnav:");
    if (navIdx >= 0) {
        content = content[0 .. navIdx] ~ "\n" ~ sb.data;
    } else {
        if (content.length > 0 && content[$ - 1] != '\n') content ~= "\n";
        content ~= "\n" ~ sb.data;
    }
    write(configPath, content);
    return true;
}

unittest {
    assert(isContentFile("index.md"));
    assert(isContentFile("guide.adoc"));
    assert(isContentFile("spec.cmk"));
    assert(isContentFile("notes.org"));
    assert(isContentFile("readme.rst"));
    assert(!isContentFile("image.png"));
}
