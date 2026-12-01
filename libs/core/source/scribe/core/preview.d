module scribe.core.preview;

import std.algorithm : startsWith;
import std.array : appender;
import std.json : JSONValue;
import std.path : extension;
import std.string : indexOf, replace, splitLines, strip, toLower;

struct PreviewResult {
    string html;
    string format;
    string engine;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["html"] = html;
        j["format"] = format;
        j["engine"] = engine;
        return j;
    }
}

private string escapeHtml(string s) {
    return s
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;");
}

private string renderInline(string line, string fmt) {
    auto s = escapeHtml(line);

    // Inline code (`code`)
    s = replaceDelimited(s, "`", "<code>", "</code>");

    if (fmt == "adoc" || fmt == "cmk" || fmt == "org" || fmt == "textile") {
        s = replaceDelimited(s, "*", "<strong>", "</strong>");
        s = replaceDelimited(s, "_", "<em>", "</em>");
    } else if (fmt == "wiki") {
        s = replaceDelimited(s, "'''", "<strong>", "</strong>");
        s = replaceDelimited(s, "''", "<em>", "</em>");
    } else {
        s = replaceDelimited(s, "**", "<strong>", "</strong>");
        s = replaceDelimited(s, "__", "<strong>", "</strong>");
        s = replaceDelimited(s, "_", "<em>", "</em>");
        s = replaceDelimited(s, "*", "<em>", "</em>");
    }
    return s;
}

private string replaceDelimited(string input, string delim, string openTag, string closeTag) {
    auto outBuf = appender!string();
    size_t pos = 0;
    while (pos < input.length) {
        auto start = input[pos .. $].indexOf(delim);
        if (start < 0) {
            outBuf.put(input[pos .. $]);
            break;
        }
        auto absStart = pos + cast(size_t) start;
        auto afterStart = absStart + delim.length;
        auto end = afterStart < input.length ? input[afterStart .. $].indexOf(delim) : -1;
        if (end <= 0) {
            outBuf.put(input[pos .. afterStart]);
            pos = afterStart;
            continue;
        }
        auto absEnd = afterStart + cast(size_t) end;
        outBuf.put(input[pos .. absStart]);
        outBuf.put(openTag);
        outBuf.put(input[afterStart .. absEnd]);
        outBuf.put(closeTag);
        pos = absEnd + delim.length;
    }
    return outBuf.data;
}

string normalizeFormat(string filePath, string explicitFmt = null) {
    auto f = explicitFmt.strip().toLower();
    if (f.length == 0) {
        auto ext = filePath.extension().toLower();
        if (ext.startsWith(".")) ext = ext[1 .. $];
        f = ext;
    }
    switch (f) {
        case "markdown":
        case "mdx":
            return "md";
        case "asciidoc":
            return "adoc";
        case "mediawiki":
            return "wiki";
        case "md":
        case "adoc":
        case "cmk":
        case "org":
        case "rst":
        case "textile":
        case "wiki":
            return f;
        default:
            return "md";
    }
}

PreviewResult renderDocumentHtml(string source, string format, string theme = "dark") {
    auto fmt = normalizeFormat("", format);
    auto bodyBuf = appender!string();
    bool inCode = false;
    bool inList = false;

    void closeList() {
        if (inList) {
            bodyBuf.put("</ul>\n");
            inList = false;
        }
    }

    foreach (raw; source.splitLines()) {
        auto line = raw.strip();

        if (line.startsWith("```") || line == "----") {
            closeList();
            if (!inCode) {
                bodyBuf.put("<pre><code>");
                inCode = true;
            } else {
                bodyBuf.put("</code></pre>\n");
                inCode = false;
            }
            continue;
        }

        if (inCode) {
            bodyBuf.put(escapeHtml(raw));
            bodyBuf.put("\n");
            continue;
        }

        if (line.length == 0) {
            closeList();
            continue;
        }

        // AsciiDoc attribute directives (:toc:, :description:, ...)
        if (fmt == "adoc" && line.startsWith(":") && line.length > 2 && line[1 .. $].indexOf(':') > 0) {
            continue;
        }

        // Headings
        int headingLevel = 0;
        string headingText;
        if (fmt == "adoc" && line.startsWith("=")) {
            while (headingLevel < cast(int) line.length && headingLevel < 6 && line[headingLevel] == '=') {
                headingLevel++;
            }
            if (headingLevel > 0 && headingLevel < cast(int) line.length && line[headingLevel] == ' ') {
                headingText = line[headingLevel .. $].strip();
            } else {
                headingLevel = 0;
            }
        } else if (fmt == "org" && line.startsWith("*")) {
            while (headingLevel < cast(int) line.length && headingLevel < 6 && line[headingLevel] == '*') {
                headingLevel++;
            }
            if (headingLevel > 0 && headingLevel < cast(int) line.length && line[headingLevel] == ' ') {
                headingText = line[headingLevel .. $].strip();
            } else {
                headingLevel = 0;
            }
        } else if (line.startsWith("#")) {
            while (headingLevel < cast(int) line.length && headingLevel < 6 && line[headingLevel] == '#') {
                headingLevel++;
            }
            if (headingLevel > 0 && headingLevel < cast(int) line.length && line[headingLevel] == ' ') {
                headingText = line[headingLevel .. $].strip();
            } else {
                headingLevel = 0;
            }
        }

        if (headingLevel > 0) {
            closeList();
            auto tag = "h" ~ cast(char)('0' + headingLevel);
            bodyBuf.put("<" ~ tag ~ ">" ~ renderInline(headingText, fmt) ~ "</" ~ tag ~ ">\n");
            continue;
        }

        // Unordered list items
        if (line.startsWith("- ") || (line.startsWith("* ") && fmt != "org")) {
            if (!inList) {
                bodyBuf.put("<ul>\n");
                inList = true;
            }
            bodyBuf.put("  <li>" ~ renderInline(line[2 .. $].strip(), fmt) ~ "</li>\n");
            continue;
        }

        closeList();
        bodyBuf.put("<p>" ~ renderInline(line, fmt) ~ "</p>\n");
    }

    closeList();
    if (inCode) bodyBuf.put("</code></pre>\n");

    auto isDark = theme.toLower() != "light";
    auto bg = isDark ? "#0b1120" : "#ffffff";
    auto fg = isDark ? "#e2e8f0" : "#0f172a";
    auto muted = isDark ? "#94a3b8" : "#475569";
    auto codeBg = isDark ? "#1e293b" : "#f1f5f9";
    auto border = isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.1)";
    auto accent = "#6366f1";

    string fullHtml =
        "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" ~
        "<style>" ~
        "body{margin:0;padding:2.5rem 3rem;background:" ~ bg ~ ";color:" ~ fg ~ ";" ~
        "font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.7;font-size:15px;}" ~
        "h1,h2,h3,h4{line-height:1.25;letter-spacing:-0.02em;margin-top:1.8rem;margin-bottom:0.75rem;}" ~
        "h1{font-size:2rem;border-bottom:1px solid " ~ border ~ ";padding-bottom:0.6rem;margin-top:0;}" ~
        "h2{font-size:1.35rem;color:" ~ accent ~ ";}" ~
        "p{margin:0 0 1rem;}" ~
        "ul{margin:0 0 1.25rem;padding-left:1.5rem;}" ~
        "li{margin:0.35rem 0;}" ~
        "code{background:" ~ codeBg ~ ";padding:0.15rem 0.4rem;border-radius:6px;font-family:ui-monospace,Consolas,monospace;font-size:0.9em;}" ~
        "pre{background:" ~ codeBg ~ ";padding:1rem 1.25rem;border-radius:12px;overflow:auto;border:1px solid " ~ border ~ ";}" ~
        "pre code{background:transparent;padding:0;}" ~
        ".scribe-badge{display:inline-block;font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:" ~ muted ~ ";margin-bottom:1.25rem;}" ~
        "</style></head><body>" ~
        "<div class=\"scribe-badge\">Scribe Native Preview (" ~ fmt ~ ")</div>" ~
        bodyBuf.data ~
        "</body></html>";

    return PreviewResult(fullHtml, fmt, "scribe-native");
}

unittest {
    auto md = renderDocumentHtml("# Hello\n\nA **bold** and `code` line.\n\n- Item one", "md", "dark");
    assert(md.html.indexOf("<h1>Hello</h1>") >= 0);
    assert(md.html.indexOf("<strong>bold</strong>") >= 0);
    assert(md.html.indexOf("<code>code</code>") >= 0);
    assert(md.html.indexOf("<li>Item one</li>") >= 0);

    auto adoc = renderDocumentHtml("= Title\n:toc:\n\n== Section\n\nSome *strong* text.", "adoc", "light");
    assert(adoc.html.indexOf("<h1>Title</h1>") >= 0);
    assert(adoc.html.indexOf("<h2>Section</h2>") >= 0);
    assert(adoc.html.indexOf("<strong>strong</strong>") >= 0);
}
