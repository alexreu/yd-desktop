import { app } from "electron";
import { execFileSync } from "child_process";
import { join } from "path";

export const getPlatformKey = () => {
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  return `${process.platform}-${arch}`;
};

let cachedPython: string | null | undefined;

/**
 * Resolve a usable python3 interpreter. The standalone yt-dlp binary (PyInstaller)
 * has a ~25s cold start on macOS, while running the yt-dlp zipapp through python3
 * starts in ~1s. GUI apps don't inherit the shell PATH, so we probe common
 * absolute locations as well. Returns null when no working interpreter is found.
 */
export const resolvePython3 = (): string | null => {
  if (cachedPython !== undefined) return cachedPython;
  if (process.platform === "win32") {
    cachedPython = null;
    return null;
  }

  const candidates = [
    "/opt/homebrew/bin/python3",
    "/usr/local/bin/python3",
    "/usr/bin/python3",
    "python3",
  ];

  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore", timeout: 4000 });
      cachedPython = candidate;
      return candidate;
    } catch {
      continue;
    }
  }

  cachedPython = null;
  return null;
};

export const getDefaultOutputDirectory = () => join(app.getPath("music"), "Youtube Sounds Downloader");

export const getBundledToolsDirectory = () => {
  const basePath = app.isPackaged ? process.resourcesPath : join(app.getAppPath(), "resources");
  return join(basePath, "tools", getPlatformKey());
};

export const getUserToolsDirectory = () => join(app.getPath("userData"), "tools", getPlatformKey());
