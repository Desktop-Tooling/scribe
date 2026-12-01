module scribe.core.profiles;

import std.algorithm : endsWith, sort;
import std.file : dirEntries, exists, isDir, readText, SpanMode;
import std.json : JSONValue;
import std.path : baseName, stripExtension;
import std.string : indexOf, lastIndexOf, splitLines, startsWith, strip;

struct VcsProfile {
    string id;
    string name;
    string host;
    string binary;
    string authUrl;
    string tokenUrl;
    string apiUrl;
    string helpUrl;
    string setupGuide;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["id"] = id;
        j["name"] = name;
        j["host"] = host;
        j["binary"] = binary;
        if (authUrl.length) j["authUrl"] = authUrl;
        if (tokenUrl.length) j["tokenUrl"] = tokenUrl;
        if (apiUrl.length) j["apiUrl"] = apiUrl;
        if (helpUrl.length) j["helpUrl"] = helpUrl;
        if (setupGuide.length) j["setupGuide"] = setupGuide;
        return j;
    }
}

bool parseSdlProfile(string content, string id, out VcsProfile profile) {
    profile = VcsProfile.init;
    profile.id = id;
    profile.binary = "git";

    foreach (rawLine; content.splitLines()) {
        auto line = rawLine.strip();
        if (line.length == 0 || line.startsWith("//") || line.startsWith("/*") || line.startsWith("#"))
            continue;

        auto firstQuote = line.indexOf('"');
        auto lastQuote = line.lastIndexOf('"');
        if (firstQuote <= 0 || lastQuote <= firstQuote)
            continue;

        auto key = line[0 .. firstQuote].strip();
        auto val = line[firstQuote + 1 .. lastQuote];

        switch (key) {
            case "name": profile.name = val; break;
            case "host": profile.host = val; break;
            case "binary": profile.binary = val; break;
            case "authUrl": profile.authUrl = val; break;
            case "tokenUrl": profile.tokenUrl = val; break;
            case "apiUrl": profile.apiUrl = val; break;
            case "helpUrl": profile.helpUrl = val; break;
            case "setupGuide": profile.setupGuide = val; break;
            default: break;
        }
    }

    return profile.name.length > 0 && profile.host.length > 0;
}

VcsProfile[] listProfiles(string profilesDir) {
    VcsProfile[] result;
    if (!exists(profilesDir) || !isDir(profilesDir)) {
        return defaultProfiles();
    }

    string[] files;
    foreach (entry; dirEntries(profilesDir, SpanMode.shallow)) {
        if (entry.isFile && entry.name.endsWith(".sdl")) {
            files ~= entry.name;
        }
    }
    files.sort();

    foreach (filePath; files) {
        auto id = filePath.baseName().stripExtension();
        VcsProfile p;
        if (parseSdlProfile(readText(filePath), id, p)) {
            result ~= p;
        }
    }

    if (result.length == 0) {
        return defaultProfiles();
    }
    return result;
}

VcsProfile[] defaultProfiles() {
    return [
        VcsProfile(
            "github",
            "GitHub",
            "github.com",
            "git",
            "https://github.com/login/oauth/authorize",
            "https://github.com/login/oauth/access_token",
            "https://api.github.com",
            "https://docs.github.com",
            "Sign in with GitHub CLI (gh auth login --web)."
        ),
        VcsProfile(
            "gitlab",
            "GitLab",
            "gitlab.com",
            "git",
            "https://gitlab.com/oauth/authorize",
            "https://gitlab.com/oauth/token",
            "https://gitlab.com/api/v4",
            "https://docs.gitlab.com",
            "Sign in with GitLab CLI (glab auth login)."
        )
    ];
}

unittest {
    auto sdl = `
        // Sample profile
        name "GitHub"
        host "github.com"
        binary "git"
        apiUrl "https://api.github.com"
    `;
    VcsProfile p;
    assert(parseSdlProfile(sdl, "github", p));
    assert(p.id == "github");
    assert(p.name == "GitHub");
    assert(p.host == "github.com");
    assert(p.apiUrl == "https://api.github.com");
}
