import { copyFileSync, cpSync, existsSync, mkdirSync, chmodSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");
const isWin = process.platform === "win32";
const exeName = isWin ? "scribe.exe" : "scribe";
const srcBin = join(repoRoot, "bin", exeName);
const resourcesDir = join(repoRoot, "apps", "desktop", "src-tauri", "resources");
const destBinDir = join(resourcesDir, "bin");
const destBin = join(destBinDir, exeName);
const srcProfiles = join(repoRoot, "profiles");
const destProfiles = join(resourcesDir, "profiles");

mkdirSync(destBinDir, { recursive: true });
mkdirSync(destProfiles, { recursive: true });

if (existsSync(srcBin)) {
  copyFileSync(srcBin, destBin);
  if (!isWin) {
    chmodSync(destBin, 0o755);
  }
  console.log(`[stage-cli] Staged ${srcBin} -> ${destBin}`);
} else {
  console.warn(
    `[stage-cli] Warning: ${srcBin} not found. Run 'dub build --compiler=ldc2 --build=release' first to bundle the native engine.`
  );
}

if (existsSync(srcProfiles)) {
  cpSync(srcProfiles, destProfiles, { recursive: true, force: true });
  console.log(`[stage-cli] Staged profiles -> ${destProfiles}`);
}
