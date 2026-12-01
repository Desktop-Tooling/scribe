module scribe.core.git;

import std.algorithm : endsWith, startsWith;
import std.file : exists, isDir, mkdirRecurse;
import std.json : JSONValue, parseJSON;
import std.path : buildPath;
import std.process : Config, execute, spawnProcess;
import std.string : indexOf, split, strip;

struct ParsedRepo {
    string owner;
    string repo;
    string host = "github.com";
    bool valid = false;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["owner"] = owner;
        j["repo"] = repo;
        j["host"] = host;
        j["valid"] = valid;
        return j;
    }
}

struct AuthStatus {
    bool authenticated = false;
    string username;
    string error;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["authenticated"] = authenticated;
        if (username.length) j["username"] = username;
        if (error.length) j["error"] = error;
        return j;
    }
}

struct GitStatusResult {
    bool isGitRepo = false;
    bool dirty = false;
    string branch = "main";
    size_t changedCount = 0;

    JSONValue toJson() const {
        JSONValue j = JSONValue.emptyObject;
        j["isGitRepo"] = isGitRepo;
        j["dirty"] = dirty;
        j["branch"] = branch;
        j["changedCount"] = changedCount;
        return j;
    }
}

private string stripGitSuffix(string s) {
    if (s.endsWith(".git")) return s[0 .. $ - 4];
    return s;
}

ParsedRepo parseRepoUrl(string rawUrl) {
    ParsedRepo result;
    auto url = rawUrl.strip();
    if (url.length == 0) return result;

    // https://host/owner/repo
    if (url.startsWith("https://") || url.startsWith("http://")) {
        auto rest = url.startsWith("https://") ? url[8 .. $] : url[7 .. $];
        auto qIdx = rest.indexOf('?');
        if (qIdx >= 0) rest = rest[0 .. qIdx];
        auto hIdx = rest.indexOf('#');
        if (hIdx >= 0) rest = rest[0 .. hIdx];
        auto parts = rest.split("/");
        if (parts.length >= 3 && parts[0].length && parts[1].length && parts[2].length) {
            result.host = parts[0];
            result.owner = parts[1];
            result.repo = stripGitSuffix(parts[2]);
            result.valid = true;
            return result;
        }
    }

    // git@host:owner/repo.git
    if (url.startsWith("git@")) {
        auto colon = url.indexOf(':');
        if (colon > 4) {
            auto host = url[4 .. colon];
            auto rest = url[colon + 1 .. $];
            auto parts = rest.split("/");
            if (parts.length >= 2 && parts[0].length && parts[1].length) {
                result.host = host;
                result.owner = parts[0];
                result.repo = stripGitSuffix(parts[1]);
                result.valid = true;
                return result;
            }
        }
    }

    // owner/repo shorthand
    auto parts = url.split("/");
    if (parts.length == 2 && parts[0].length && parts[1].length && !parts[0].startsWith(".") && parts[0].indexOf(':') < 0) {
        result.host = "github.com";
        result.owner = parts[0];
        result.repo = stripGitSuffix(parts[1]);
        result.valid = true;
    }

    return result;
}

private auto runHidden(string[] args, string workDir = null) {
    return execute(args, null, Config.suppressConsole, size_t.max, workDir);
}

JSONValue cloneRepo(string rawUrl, string cloneDir) {
    JSONValue res = JSONValue.emptyObject;
    auto parsed = parseRepoUrl(rawUrl);
    if (!parsed.valid) {
        res["success"] = false;
        res["error"] = "Invalid repository URL";
        return res;
    }

    try {
        mkdirRecurse(cloneDir);
        auto localPath = buildPath(cloneDir, parsed.owner ~ "-" ~ parsed.repo);
        if (exists(localPath) && isDir(localPath)) {
            res["success"] = true;
            res["localPath"] = localPath;
            return res;
        }

        if (parsed.host == "github.com") {
            try {
                auto ghRes = runHidden(["gh", "repo", "clone", parsed.owner ~ "/" ~ parsed.repo, localPath]);
                if (ghRes.status == 0) {
                    res["success"] = true;
                    res["localPath"] = localPath;
                    return res;
                }
            } catch (Exception) {}
        }

        auto httpsUrl = "https://" ~ parsed.host ~ "/" ~ parsed.owner ~ "/" ~ parsed.repo ~ ".git";
        auto gitRes = runHidden(["git", "clone", httpsUrl, localPath]);
        if (gitRes.status == 0) {
            res["success"] = true;
            res["localPath"] = localPath;
            return res;
        }
        res["success"] = false;
        res["error"] = gitRes.output.strip();
        return res;
    } catch (Exception e) {
        res["success"] = false;
        res["error"] = e.msg;
        return res;
    }
}

GitStatusResult getGitStatus(string repoRoot) {
    GitStatusResult status;
    try {
        auto rev = runHidden(["git", "-C", repoRoot, "rev-parse", "--abbrev-ref", "HEAD"]);
        if (rev.status != 0) return status;
        status.isGitRepo = true;
        auto b = rev.output.strip();
        if (b.length > 0 && b != "HEAD") status.branch = b;

        auto st = runHidden(["git", "-C", repoRoot, "status", "--porcelain"]);
        if (st.status == 0) {
            size_t count = 0;
            foreach (line; st.output.split("\n")) {
                if (line.strip().length > 0) count++;
            }
            status.changedCount = count;
            status.dirty = count > 0;
        }
    } catch (Exception) {}
    return status;
}

JSONValue commitAndPush(string repoRoot, string message) {
    JSONValue res = JSONValue.emptyObject;
    auto msg = message.strip().length ? message.strip() : "Update content via Scribe";
    try {
        auto add = runHidden(["git", "-C", repoRoot, "add", "-A"]);
        if (add.status != 0) {
            res["success"] = false;
            res["error"] = add.output.strip();
            return res;
        }
        auto commit = runHidden(["git", "-C", repoRoot, "commit", "-m", msg]);
        if (commit.status != 0) {
            res["success"] = false;
            res["error"] = commit.output.strip();
            return res;
        }
        auto push = runHidden(["git", "-C", repoRoot, "push"]);
        res["success"] = (push.status == 0);
        if (push.status != 0) res["error"] = push.output.strip();
        return res;
    } catch (Exception e) {
        res["success"] = false;
        res["error"] = e.msg;
        return res;
    }
}

AuthStatus checkAuth(string providerId) {
    AuthStatus status;
    try {
        if (providerId == "github") {
            auto r = runHidden(["gh", "api", "user", "--jq", ".login"]);
            if (r.status == 0 && r.output.strip().length > 0) {
                status.authenticated = true;
                status.username = r.output.strip();
            } else {
                status.error = r.output.strip();
            }
        } else if (providerId == "gitlab") {
            auto r = runHidden(["glab", "api", "user", "--jq", ".username"]);
            if (r.status == 0 && r.output.strip().length > 0) {
                status.authenticated = true;
                status.username = r.output.strip();
            } else {
                status.error = r.output.strip();
            }
        }
    } catch (Exception e) {
        status.error = e.msg;
    }
    return status;
}

bool startAuthLogin(string providerId) {
    try {
        if (providerId == "github") {
            spawnProcess(["gh", "auth", "login", "--web", "--git-protocol", "https"]);
            return true;
        }
        if (providerId == "gitlab") {
            spawnProcess(["glab", "auth", "login"]);
            return true;
        }
    } catch (Exception) {}
    return false;
}

bool logoutProvider(string providerId) {
    try {
        if (providerId == "github") {
            auto r = runHidden(["gh", "auth", "logout", "-h", "github.com", "--yes"]);
            return r.status == 0;
        }
        if (providerId == "gitlab") {
            auto r = runHidden(["glab", "auth", "logout"]);
            return r.status == 0;
        }
    } catch (Exception) {}
    return false;
}

unittest {
    auto r1 = parseRepoUrl("https://github.com/Desktop-Tooling/scribe.git");
    assert(r1.valid && r1.host == "github.com" && r1.owner == "Desktop-Tooling" && r1.repo == "scribe");

    auto r2 = parseRepoUrl("git@gitlab.com:myorg/docs.git");
    assert(r2.valid && r2.host == "gitlab.com" && r2.owner == "myorg" && r2.repo == "docs");

    auto r3 = parseRepoUrl("Desktop-Tooling/scribe");
    assert(r3.valid && r3.host == "github.com" && r3.owner == "Desktop-Tooling" && r3.repo == "scribe");

    auto r4 = parseRepoUrl("C:\\Users\\demo\\local");
    assert(!r4.valid);
}
