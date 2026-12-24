import { existsSync } from "fs";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { YT_DLP_ZIPAPP_NAME, executableName, pickActiveInstall, type ToolInstall } from "../../shared/tool-releases";
import type { ToolName, ToolStatus, UpdateToolsResult, ToolsStatus } from "../../shared/types";
import { downloadFile } from "./download-file";
import { getBundledToolsDirectory, getPlatformKey, getUserToolsDirectory, resolvePython3 } from "./path-service";
import { getLatestTool, type LatestTool } from "./tool-metadata-service";

const execFileAsync = promisify(execFile);

const TOOL_NAMES: ToolName[] = ["yt-dlp", "ffmpeg"];

type ManifestEntry = { version: string; executable: string };

type ToolManifest = {
  tools: Partial<Record<ToolName, ManifestEntry>>;
};

const manifestPath = (directory: string) => join(directory, "manifest.json");

const readManifest = async (directory: string): Promise<ToolManifest> => {
  try {
    return JSON.parse(await readFile(manifestPath(directory), "utf8")) as ToolManifest;
  } catch {
    return { tools: {} };
  }
};

const writeManifest = async (directory: string, manifest: ToolManifest) => {
  await mkdir(directory, { recursive: true });
  await writeFile(manifestPath(directory), JSON.stringify(manifest, null, 2));
};

const getInstall = async (directory: string, tool: ToolName): Promise<ToolInstall | null> => {
  const entry = (await readManifest(directory)).tools[tool];
  const path = join(directory, entry?.executable ?? executableName(tool, getPlatformKey()));
  return existsSync(path) ? { version: entry?.version ?? null, path } : null;
};

const getInstalls = async (tool: ToolName) => {
  const [user, bundled] = await Promise.all([
    getInstall(getUserToolsDirectory(), tool),
    getInstall(getBundledToolsDirectory(), tool),
  ]);
  return { bundled, active: pickActiveInstall(user, bundled) };
};

export const getToolPath = async (tool: ToolName) => (await getInstalls(tool)).active?.path ?? null;

export type YtDlpInvocation = { command: string; baseArgs: string[] };

/**
 * Pick the fastest available way to run the active yt-dlp:
 * 1. python3 + zipapp (~1s cold start), when a python3 interpreter exists.
 * 2. The standalone binary as a self-contained fallback (slower cold start on macOS).
 * Both are taken from the same directory, so the version shown is the version run.
 */
export const getYtDlpInvocation = async (): Promise<YtDlpInvocation | null> => {
  const standalone = await getToolPath("yt-dlp");
  if (!standalone) return null;

  const zipapp = join(dirname(standalone), YT_DLP_ZIPAPP_NAME);
  const python = existsSync(zipapp) ? resolvePython3() : null;
  return python ? { command: python, baseArgs: [zipapp] } : { command: standalone, baseArgs: [] };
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

// Swap the file in with a rename: an interrupted copy never leaves a broken tool behind,
// and macOS kills signed binaries that are overwritten in place.
const placeFile = async (sourcePath: string, destinationPath: string) => {
  const stagedPath = `${destinationPath}.new`;
  await copyFile(sourcePath, stagedPath);
  if (process.platform !== "win32") await chmod(stagedPath, 0o755);
  await rename(stagedPath, destinationPath);
};

const installTool = async ({ download, zipapp }: LatestTool, targetDirectory: string): Promise<ManifestEntry> => {
  await mkdir(targetDirectory, { recursive: true });
  const tempDirectory = await mkdtemp(join(tmpdir(), "yd-tools-"));
  const downloadedPath = join(tempDirectory, download.archive ? `archive.${download.archive}` : download.executable);
  const zipappPath = join(tempDirectory, YT_DLP_ZIPAPP_NAME);

  try {
    await Promise.all([
      downloadFile(download.url, downloadedPath, download.sha256),
      zipapp ? downloadFile(zipapp.url, zipappPath, zipapp.sha256) : null,
    ]);

    const extractDirectory = join(tempDirectory, "extract");
    if (download.archive) await extractArchive(downloadedPath, extractDirectory);
    const sourcePath = download.archive ? await findExecutable(extractDirectory, download.executable) : downloadedPath;

    await placeFile(sourcePath, join(targetDirectory, download.executable));
    if (zipapp) await placeFile(zipappPath, join(targetDirectory, YT_DLP_ZIPAPP_NAME));

    return { version: download.version, executable: download.executable };
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
};

export const checkToolsStatus = async (): Promise<ToolsStatus> => {
  const tools = await Promise.all(
    TOOL_NAMES.map(async (name): Promise<ToolStatus> => {
      const { bundled, active } = await getInstalls(name);
      // The latest-version lookup hits the GitHub API and can fail (offline,
      // firewall, rate limit). Don't let that hide the installed versions.
      const latestVersion = await getLatestTool(name).then(({ download }) => download.version, () => null);
      const activeVersion = active?.version ?? null;

      return {
        name,
        bundledVersion: bundled?.version ?? null,
        activeVersion,
        latestVersion,
        needsUpdate: latestVersion !== null && activeVersion !== latestVersion,
        path: active?.path ?? null,
      };
    }),
  );

  return { tools };
};

const updateTool = async (name: ToolName, targetDirectory: string): Promise<ToolManifest["tools"]> => {
  const latest = await getLatestTool(name);
  const { active } = await getInstalls(name);
  if (active?.version === latest.download.version) return {};
  return { [name]: await installTool(latest, targetDirectory) };
};

export const updateTools = async (): Promise<UpdateToolsResult> => {
  const targetDirectory = getUserToolsDirectory();
  const results = await Promise.allSettled(TOOL_NAMES.map((name) => updateTool(name, targetDirectory)));

  // Record what succeeded even when another tool failed: yt-dlp must stay updatable.
  const manifest = await readManifest(targetDirectory);
  const installed = results.map((result) => (result.status === "fulfilled" ? result.value : {}));
  await writeManifest(targetDirectory, { tools: Object.assign({}, manifest.tools, ...installed) });

  const failures = results.flatMap((result, index) =>
    result.status === "rejected"
      ? [`${TOOL_NAMES[index]}: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`]
      : [],
  );
  if (failures.length > 0) throw new Error(failures.join(" · "));

  return { updated: (await checkToolsStatus()).tools };
};
