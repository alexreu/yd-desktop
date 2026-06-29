import { app } from "electron";
import { execFileSync } from "child_process";
import { join } from "path";

export const getPlatformKey = () => {
  const arch = process.arch === "arm64" ? "arm64" : "x64";
  return `${process.platform}-${arch}`;
};

let cachedPython: string | null | undefined;

const bundledPythonCandidates = (): string[] => {
  // Defined later in the file; referenced lazily to keep declaration order simple.
  const directories = [getUserToolsDirectory(), getBundledToolsDirectory()];
  const relative =
    process.platform === "win32" ? join("python", "python.exe") : join("python", "bin", "python3");
  return directories.map((directory) => join(directory, relative));
};

/**
 * Resolve a usable Python interpreter to run the yt-dlp zipapp (~1s start vs
 * ~25s for the PyInstaller standalone binary). Prefers the standalone Python
 * bundled with the app so it works without any Python installed on the machine,
 * then falls back to a system interpreter. GUI apps don't inherit the shell
 * PATH, so we probe common absolute locations too.
 */
export const resolvePython3 = (): string | null => {
  if (cachedPython !== undefined) return cachedPython;

  const systemCandidates =
    process.platform === "win32"
      ? ["python", "python3"]
      : ["/opt/homebrew/bin/python3", "/usr/local/bin/python3", "/usr/bin/python3", "python3"];

  const candidates = [...bundledPythonCandidates(), ...systemCandidates];

  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore", timeout: 5000 });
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
