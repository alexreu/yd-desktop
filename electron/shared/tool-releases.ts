// Pure description of where the bundled tools come from. Shared by the app and by
// scripts/download-tools.js (run directly by Node), so keep it free of runtime imports.
import type { ToolName } from "./types";

export type ReleaseAsset = {
  name: string;
  browser_download_url: string;
  digest?: string | null;
};

export type Release = {
  tag_name: string;
  assets: ReleaseAsset[];
};

export type RemoteFile = {
  url: string;
  sha256: string | null;
};

export type ToolDownload = RemoteFile & {
  name: ToolName;
  version: string;
  archive: "zip" | "tar.xz" | null;
  executable: string;
};

export type ToolInstall = {
  version: string | null;
  path: string;
};

type ToolSource = {
  repository: string;
  assets: Record<string, RegExp>;
};

export const YT_DLP_ZIPAPP_NAME = "yt-dlp.pyz";

// Patterns are anchored on purpose: a loose match on "gpl" once shipped the
// "gpl-shared" build, whose ffmpeg cannot start without its separate libraries.
export const TOOL_SOURCES: Record<ToolName, ToolSource> = {
  "yt-dlp": {
    repository: "yt-dlp/yt-dlp",
    assets: {
      "darwin-arm64": /^yt-dlp_macos$/,
      "darwin-x64": /^yt-dlp_macos$/,
      "win32-x64": /^yt-dlp\.exe$/,
      "linux-x64": /^yt-dlp_linux$/,
    },
  },
  ffmpeg: {
    repository: "jellyfin/jellyfin-ffmpeg",
    assets: {
      "darwin-arm64": /^jellyfin-ffmpeg_[\d.-]+_portable_macarm64-gpl\.tar\.xz$/,
      "darwin-x64": /^jellyfin-ffmpeg_[\d.-]+_portable_mac64-gpl\.tar\.xz$/,
      "win32-x64": /^jellyfin-ffmpeg_[\d.-]+_portable_win64-clang-gpl\.zip$/,
      "linux-x64": /^jellyfin-ffmpeg_[\d.-]+_portable_linux64-gpl\.tar\.xz$/,
    },
  },
};

export const latestReleaseUrl = (tool: ToolName) =>
  `https://api.github.com/repos/${TOOL_SOURCES[tool].repository}/releases/latest`;

export const executableName = (tool: ToolName, platformKey: string) =>
  platformKey.startsWith("win32") ? `${tool}.exe` : tool;

/**
 * Windows 10+ ships a tar that also reads zip files. Its full path matters: Git for Windows
 * puts another tar in the PATH, which reads neither zip files nor "C:" paths.
 */
export const tarCommand = (platform: string, systemRoot = "C:\\Windows") =>
  platform === "win32" ? `${systemRoot}\\System32\\tar.exe` : "tar";

const toRemoteFile = (asset: ReleaseAsset): RemoteFile => ({
  url: asset.browser_download_url,
  sha256: asset.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1] ?? null,
});

const findAsset = (release: Release, pattern: RegExp): ReleaseAsset => {
  const asset = release.assets.find(({ name }) => pattern.test(name));
  if (!asset) throw new Error(`No asset matching ${pattern} in ${release.tag_name}`);
  return asset;
};

const archiveType = (name: string): ToolDownload["archive"] => {
  if (name.endsWith(".zip")) return "zip";
  return name.endsWith(".tar.xz") ? "tar.xz" : null;
};

export const resolveToolDownload = (tool: ToolName, platformKey: string, release: Release): ToolDownload => {
  const pattern = TOOL_SOURCES[tool].assets[platformKey];
  if (!pattern) throw new Error(`${tool} is not available for ${platformKey}`);
  const asset = findAsset(release, pattern);

  return {
    ...toRemoteFile(asset),
    name: tool,
    version: release.tag_name,
    archive: archiveType(asset.name),
    executable: executableName(tool, platformKey),
  };
};

/** The cross-platform python launcher, which starts much faster than the standalone binary. */
export const resolveYtDlpZipapp = (release: Release): RemoteFile => toRemoteFile(findAsset(release, /^yt-dlp$/));

const versionParts = (version: string | null) => (version?.match(/\d+/g) ?? []).map(Number);

/** Versions without any number ("latest", used by releases up to 1.0.3) rank below all others. */
export const compareVersions = (left: string | null, right: string | null): number => {
  const leftParts = versionParts(left);
  const rightParts = versionParts(right);
  const length = Math.max(leftParts.length, rightParts.length);
  const differences = Array.from({ length }, (_, index) => (leftParts[index] ?? -1) - (rightParts[index] ?? -1));
  return differences.find((difference) => difference !== 0) ?? 0;
};

/** A tool updated by the user only wins while it is newer than the one shipped with the app. */
export const pickActiveInstall = (user: ToolInstall | null, bundled: ToolInstall | null): ToolInstall | null => {
  if (!user || !bundled) return user ?? bundled;
  return compareVersions(user.version, bundled.version) > 0 ? user : bundled;
};
