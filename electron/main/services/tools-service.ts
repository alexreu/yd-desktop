import { existsSync } from "fs";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { basename, join } from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import type { ToolName, ToolStatus, UpdateToolsResult, ToolsStatus } from "../../shared/types";
import { downloadFile } from "./download-file";
import { getBundledToolsDirectory, getUserToolsDirectory, resolvePython3 } from "./path-service";
import { getLatestToolDownloads, getLatestYtDlpZipappUrl, type ToolDownload } from "./tool-metadata-service";

export const YT_DLP_ZIPAPP_NAME = "yt-dlp.pyz";

const execFileAsync = promisify(execFile);

type ToolManifest = {
  tools: Record<ToolName, { version: string; executable: string }>;
};

const emptyManifest = (): ToolManifest => ({ tools: {} as ToolManifest["tools"] });

const manifestPath = (directory: string) => join(directory, "manifest.json");

const readManifest = async (directory: string): Promise<ToolManifest> => {
  try {
    return JSON.parse(await readFile(manifestPath(directory), "utf8")) as ToolManifest;
  } catch {
    return emptyManifest();
  }
};

const writeManifest = async (directory: string, manifest: ToolManifest) => {
  await mkdir(directory, { recursive: true });
  await writeFile(manifestPath(directory), JSON.stringify(manifest, null, 2));
};

const executableName = (tool: ToolName) => {
  if (tool === "yt-dlp") return process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp";
  return process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
};

const getToolPathFrom = async (directory: string, tool: ToolName) => {
  const manifest = await readManifest(directory);
  const executable = manifest.tools[tool]?.executable ?? executableName(tool);
  const toolPath = join(directory, executable);
  return existsSync(toolPath) ? toolPath : null;
};

export const getToolPath = async (tool: ToolName) => {
  const userPath = await getToolPathFrom(getUserToolsDirectory(), tool);
  if (userPath) return userPath;
  return getToolPathFrom(getBundledToolsDirectory(), tool);
};

const getYtDlpZipappPath = (): string | null => {
  for (const directory of [getUserToolsDirectory(), getBundledToolsDirectory()]) {
    const candidate = join(directory, YT_DLP_ZIPAPP_NAME);
    if (existsSync(candidate)) return candidate;
  }
  return null;
};

export type YtDlpInvocation = { command: string; baseArgs: string[] };

/**
 * Pick the fastest available way to run yt-dlp:
 * 1. python3 + bundled zipapp (~1s cold start), when a python3 interpreter exists.
 * 2. The standalone binary as a self-contained fallback (slower cold start on macOS).
 */
export const getYtDlpInvocation = async (): Promise<YtDlpInvocation | null> => {
  const python = resolvePython3();
  if (python) {
    const zipapp = getYtDlpZipappPath();
    if (zipapp) return { command: python, baseArgs: [zipapp] };
  }

  const standalone = await getToolPath("yt-dlp");
  if (standalone) return { command: standalone, baseArgs: [] };

  return null;
};

const installYtDlpZipapp = async (targetDirectory: string) => {
  const url = await getLatestYtDlpZipappUrl();
  if (!url) return;
  await downloadFile(url, join(targetDirectory, YT_DLP_ZIPAPP_NAME));
};

const getInstalledVersion = async (directory: string, tool: ToolName) => {
  const manifest = await readManifest(directory);
  return manifest.tools[tool]?.version ?? null;
};

const findExecutable = async (directory: string, hint: string): Promise<string> => {
  const { readdir, stat } = await import("fs/promises");
  const entries = await readdir(directory);

  for (const entry of entries) {
    const fullPath = join(directory, entry);
    const details = await stat(fullPath);
    if (details.isDirectory()) {
      try {
        return await findExecutable(fullPath, hint);
      } catch {
        continue;
      }
    }
    if (entry === hint) return fullPath;
  }

  throw new Error(`Unable to find ${hint} in archive`);
};

const extractArchive = async (archivePath: string, outputDirectory: string) => {
  await mkdir(outputDirectory, { recursive: true });
  if (archivePath.endsWith(".zip")) {
    if (process.platform === "win32") {
      await execFileAsync("powershell", ["-NoProfile", "-Command", `Expand-Archive -Path '${archivePath}' -DestinationPath '${outputDirectory}' -Force`]);
      return;
    }
    await execFileAsync("unzip", ["-o", archivePath, "-d", outputDirectory]);
    return;
  }
  await execFileAsync("tar", ["-xf", archivePath, "-C", outputDirectory]);
};

const installTool = async (download: ToolDownload, targetDirectory: string) => {
  await mkdir(targetDirectory, { recursive: true });
  const tempDirectory = await mkdtemp(join(tmpdir(), "yd-tools-"));
  const downloadedFileName = download.archive
    ? `${download.name}.${download.url.includes("zip") ? "zip" : "tar.xz"}`
    : basename(download.url.split("?")[0]) || download.executableName;
  const downloadedPath = join(tempDirectory, downloadedFileName);

  try {
    await downloadFile(download.url, downloadedPath);

    const sourcePath = download.archive
      ? await (async () => {
          const extractDirectory = join(tempDirectory, "extract");
          await extractArchive(downloadedPath, extractDirectory);
          return findExecutable(extractDirectory, download.archiveExecutableHint ?? download.executableName);
        })()
      : downloadedPath;

    const destinationPath = join(targetDirectory, download.executableName);
    await copyFile(sourcePath, destinationPath);
    if (process.platform !== "win32") {
      await chmod(destinationPath, 0o755);
    }

    const manifest = await readManifest(targetDirectory);
    manifest.tools[download.name] = {
      version: download.version,
      executable: download.executableName,
    };
    await writeManifest(targetDirectory, manifest);
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
};

const TOOL_NAMES: ToolName[] = ["yt-dlp", "ffmpeg"];

export const checkToolsStatus = async (): Promise<ToolsStatus> => {
  const userDirectory = getUserToolsDirectory();
  const bundledDirectory = getBundledToolsDirectory();

  // The latest-version lookup hits the GitHub API and can fail (offline,
  // firewall, rate limit). Don't let that hide the bundled/installed versions.
  let latestByName: Partial<Record<ToolName, string>> = {};
  try {
    const latestDownloads = await getLatestToolDownloads();
    latestByName = Object.fromEntries(latestDownloads.map((download) => [download.name, download.version]));
  } catch {
    latestByName = {};
  }

  const tools = await Promise.all(
    TOOL_NAMES.map(async (name): Promise<ToolStatus> => {
      const userVersion = await getInstalledVersion(userDirectory, name);
      const bundledVersion = await getInstalledVersion(bundledDirectory, name);
      const path = await getToolPath(name);
      const activeVersion = userVersion ?? bundledVersion;
      const latestVersion = latestByName[name] ?? null;

      return {
        name,
        bundledVersion,
        activeVersion,
        latestVersion,
        needsUpdate: latestVersion !== null && activeVersion !== latestVersion,
        path,
      };
    }),
  );

  return { tools };
};

export const updateTools = async (): Promise<UpdateToolsResult> => {
  const downloads = await getLatestToolDownloads();
  const targetDirectory = getUserToolsDirectory();
  await Promise.all([
    ...downloads.map((download) => installTool(download, targetDirectory)),
    installYtDlpZipapp(targetDirectory),
  ]);
  const status = await checkToolsStatus();
  return { updated: status.tools };
};
