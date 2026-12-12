module app;

import std.array : appender;
import std.file : exists, readText;
import std.json : JSONValue;
import std.path : buildPath, dirName;
import std.stdio : stdin, stderr, writeln, writefln;
import std.string : split, strip, toLower;

import prohelp.config : InterceptConfig;
import prohelp.intercept : intercept, interceptHelp;
import tgc.gcobj;

import scribe.core;

private immutable string embeddedHelpSdl = import("help.sdl");

int main(string[] args) {
    auto helpCfg = InterceptConfig.fromContent(embeddedHelpSdl, "help.sdl");

    if (args.length < 2) {
        intercept([args[0], "-help"], helpCfg);
        return 0;
    }
    auto helpResult = interceptHelp(args, helpCfg);
    if (helpResult.consumed) {
        return helpResult.exitCode;
    }

    auto cmd = args[1].strip().toLower();
    auto rest = args.length > 2 ? args[2 .. $] : [];

    try {
        switch (cmd) {
            case "doctor":
                return cmdDoctor(rest);
            case "profiles":
                return cmdProfiles(args[0], rest);
            case "detect":
                return cmdDetect(rest);
            case "tree":
                return cmdTree(rest);
            case "read":
                return cmdRead(rest);
            case "write":
                return cmdWrite(rest);
            case "preview":
                return cmdPreview(rest);
            case "parse-url":
                return cmdParseUrl(rest);
            case "clone":
                return cmdClone(rest);
            case "status":
                return cmdStatus(rest);
            case "publish":
                return cmdPublish(rest);
            case "auth":
                return cmdAuth(rest);
            case "sample":
                return cmdSample(rest);
            case "tool-path":
                return cmdToolPath(rest);
            case "install-tool":
                return cmdInstallTool(rest);
            case "write-nav":
                return cmdWriteNav(rest);
            default:
                stderr.writefln("Unknown command '%s'. Run `scribe ?` for usage.", cmd);
                return 2;
        }
    } catch (Exception e) {
        stderr.writefln("scribe error: %s", e.msg);
        return 1;
    }
}

private string readAllStdin() {
    auto buf = appender!string();
    char[4096] chunk;
    while (!stdin.eof) {
        auto slice = stdin.rawRead(chunk[]);
        if (slice.length == 0) break;
        buf.put(slice);
    }
    return buf.data;
}

private int cmdDoctor(string[] args) {
    auto s = checkTools();
    writeln(s.toJson().toString());
    return 0;
}

private int cmdProfiles(string exePath, string[] args) {
    string dir;
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--dir" && i + 1 < args.length) {
            dir = args[++i];
        }
    }
    if (dir.length == 0) {
        auto exeDir = dirName(exePath);
        auto candidates = [
            buildPath(exeDir, "profiles"),
            buildPath(exeDir, "..", "profiles"),
            "profiles"
        ];
        foreach (c; candidates) {
            if (exists(c)) {
                dir = c;
                break;
            }
        }
    }
    auto profs = listProfiles(dir);
    JSONValue[] arr;
    foreach (p; profs) arr ~= p.toJson();
    writeln(JSONValue(arr).toString());
    return 0;
}

private int cmdDetect(string[] args) {
    string repoDir;
    foreach (a; args) {
        if (a != "--json" && repoDir.length == 0) repoDir = a;
    }
    if (repoDir.length == 0) throw new Exception("Missing <repo-dir>");
    writeln(detectSsg(repoDir).toJson().toString());
    return 0;
}

private int cmdTree(string[] args) {
    string repoDir;
    string[] roots;
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--roots" && i + 1 < args.length) {
            foreach (r; args[++i].split(",")) {
                roots ~= r.strip();
            }
        } else if (args[i] != "--json" && repoDir.length == 0) {
            repoDir = args[i];
        }
    }
    if (repoDir.length == 0) throw new Exception("Missing <repo-dir>");
    if (roots.length == 0) {
        roots = detectSsg(repoDir).contentRoots;
    }
    auto nodes = getFileTree(repoDir, roots);
    JSONValue[] arr;
    foreach (n; nodes) arr ~= n.toJson();
    writeln(JSONValue(arr).toString());
    return 0;
}

private int cmdRead(string[] args) {
    string[] pos;
    foreach (a; args) if (a != "--json") pos ~= a;
    if (pos.length < 2) throw new Exception("Usage: scribe read <repo-dir> <rel-path>");
    auto content = readRepoFile(pos[0], pos[1]);
    JSONValue j = JSONValue.emptyObject;
    j["path"] = pos[1];
    j["content"] = content;
    writeln(j.toString());
    return 0;
}

private int cmdWrite(string[] args) {
    string[] pos;
    string content;
    bool hasContent = false;
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--content" && i + 1 < args.length) {
            content = args[++i];
            hasContent = true;
        } else if (args[i] != "--json") {
            pos ~= args[i];
        }
    }
    if (pos.length < 2) throw new Exception("Usage: scribe write <repo-dir> <rel-path>");
    if (!hasContent) content = readAllStdin();
    writeRepoFile(pos[0], pos[1], content);
    JSONValue j = JSONValue.emptyObject;
    j["success"] = true;
    j["path"] = pos[1];
    writeln(j.toString());
    return 0;
}

private int cmdPreview(string[] args) {
    string filePath;
    string fmt;
    string theme = "dark";
    bool useStdin = false;
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--format" && i + 1 < args.length) {
            fmt = args[++i];
        } else if (args[i] == "--theme" && i + 1 < args.length) {
            theme = args[++i];
        } else if (args[i] == "--stdin") {
            useStdin = true;
        } else if (args[i] != "--json" && filePath.length == 0) {
            filePath = args[i];
        }
    }
    auto source = useStdin ? readAllStdin() : (filePath.length && exists(filePath) ? readText(filePath) : "");
    auto resolvedFmt = normalizeFormat(filePath, fmt);
    auto rendered = renderDocumentHtml(source, resolvedFmt, theme);
    writeln(rendered.toJson().toString());
    return 0;
}

private int cmdParseUrl(string[] args) {
    string url;
    foreach (a; args) if (a != "--json" && url.length == 0) url = a;
    writeln(parseRepoUrl(url).toJson().toString());
    return 0;
}

private int cmdClone(string[] args) {
    string url;
    string intoDir = defaultSampleParentDir();
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--into" && i + 1 < args.length) {
            intoDir = args[++i];
        } else if (args[i] != "--json" && url.length == 0) {
            url = args[i];
        }
    }
    writeln(cloneRepo(url, intoDir).toString());
    return 0;
}

private int cmdStatus(string[] args) {
    string repoDir;
    foreach (a; args) if (a != "--json" && repoDir.length == 0) repoDir = a;
    if (repoDir.length == 0) throw new Exception("Missing <repo-dir>");
    writeln(getGitStatus(repoDir).toJson().toString());
    return 0;
}

private int cmdPublish(string[] args) {
    string repoDir;
    string msg = "Update content via Scribe";
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--message" && i + 1 < args.length) {
            msg = args[++i];
        } else if (args[i] != "--json" && repoDir.length == 0) {
            repoDir = args[i];
        }
    }
    if (repoDir.length == 0) throw new Exception("Missing <repo-dir>");
    writeln(commitAndPush(repoDir, msg).toString());
    return 0;
}

private int cmdAuth(string[] args) {
    string[] pos;
    foreach (a; args) if (a != "--json") pos ~= a;
    if (pos.length < 2) throw new Exception("Usage: scribe auth <check|login|logout> <provider-id>");
    auto action = pos[0].toLower();
    auto provider = pos[1].toLower();

    if (action == "check") {
        writeln(checkAuth(provider).toJson().toString());
        return 0;
    } else if (action == "login") {
        JSONValue j = JSONValue.emptyObject;
        j["started"] = startAuthLogin(provider);
        writeln(j.toString());
        return 0;
    } else if (action == "logout") {
        JSONValue j = JSONValue.emptyObject;
        j["success"] = logoutProvider(provider);
        writeln(j.toString());
        return 0;
    }
    throw new Exception("Unknown auth action: " ~ action);
}

private int cmdSample(string[] args) {
    string dir;
    for (size_t i = 0; i < args.length; i++) {
        if (args[i] == "--dir" && i + 1 < args.length) {
            dir = args[++i];
        }
    }
    auto path = createSampleRepo(dir);
    JSONValue j = JSONValue.emptyObject;
    j["path"] = path;
    writeln(j.toString());
    return 0;
}

private int cmdToolPath(string[] args) {
    string tool;
    foreach (a; args) if (a != "--json" && tool.length == 0) tool = a;
    if (tool.length == 0) throw new Exception("Missing <command>");
    JSONValue j = JSONValue.emptyObject;
    j["command"] = tool;
    j["path"] = getToolPath(tool);
    writeln(j.toString());
    return 0;
}

private int cmdInstallTool(string[] args) {
    string id;
    foreach (a; args) if (a != "--json" && id.length == 0) id = a;
    if (id.length == 0) throw new Exception("Missing <winget-id>");
    writeln(installTool(id).toString());
    return 0;
}

private int cmdWriteNav(string[] args) {
    string repoDir;
    foreach (a; args) if (a != "--json" && repoDir.length == 0) repoDir = a;
    if (repoDir.length == 0) throw new Exception("Missing <repo-dir>");
    JSONValue j = JSONValue.emptyObject;
    j["success"] = writeMkDocsNav(repoDir);
    writeln(j.toString());
    return 0;
}
