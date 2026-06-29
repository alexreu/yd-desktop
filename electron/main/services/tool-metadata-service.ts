import { get } from "https";
import type { ToolName } from "../../shared/types";
import { getPlatformKey } from "./path-service";

type GithubAsset = {
  name: string;
  browser_download_url: string;
};

type GithubRelease = {
  tag_name: string;
  assets: GithubAsset[];
};

export type ToolDownload = {
  name: ToolName;
  version: string;
  url: string;
  archive: boolean;
  executableName: string;
  archiveExecutableHint?: string;
};

const getJson = <T>(url: string): Promise<T> =>
  new Promise((resolve, reject) => {
    get(
      url,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "YD-Desktop-App",
        },
      },
      (response) => {
        let data = "";
        response.on("data", (chunk) => {
          data += chunk;
        });
        response.on("end", () => {
          try {
            resolve(JSON.parse(data) as T);
          } catch (error) {
            reject(error);
          }
        });
      },
    ).on("error", reject);
  });

const findAsset = (release: GithubRelease, predicates: Array<(asset: GithubAsset) => boolean>) => {
  const asset = release.assets.find((candidate) => predicates.every((predicate) => predicate(candidate)));
  if (!asset) {
    throw new Error(`No matching asset found in ${release.tag_name}`);
  }
  return asset;
};

export const getLatestYtDlpDownload = async (): Promise<ToolDownload> => {
  const release = await getJson<GithubRelease>("https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest");
  const platformKey = getPlatformKey();
  const assetName = (() => {
    if (platformKey.startsWith("win32")) return "yt-dlp.exe";
    if (platformKey.startsWith("darwin")) return "yt-dlp_macos";
    return "yt-dlp_linux";
  })();
  const asset = findAsset(release, [(candidate) => candidate.name === assetName]);

  return {
    name: "yt-dlp",
    version: release.tag_name,
    url: asset.browser_download_url,
    archive: false,
    executableName: process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp",
  };
};

export const getLatestFfmpegDownload = async (): Promise<ToolDownload> => {
  const platformKey = getPlatformKey();

  if (platformKey.startsWith("darwin")) {
    return {
      name: "ffmpeg",
      version: "evermeet-stable",
      url: "https://evermeet.cx/ffmpeg/getrelease/zip",
      archive: true,
      executableName: "ffmpeg",
      archiveExecutableHint: "ffmpeg",
    };
  }

  const release = await getJson<GithubRelease>("https://api.github.com/repos/BtbN/FFmpeg-Builds/releases/latest");
  const asset = platformKey.startsWith("win32")
    ? findAsset(release, [
        (candidate) => candidate.name.includes("win64"),
        (candidate) => candidate.name.includes("gpl"),
        (candidate) => candidate.name.endsWith(".zip"),
      ])
    : findAsset(release, [
        (candidate) => candidate.name.includes("linux64"),
        (candidate) => candidate.name.includes("gpl"),
        (candidate) => candidate.name.endsWith(".tar.xz"),
      ]);

  return {
    name: "ffmpeg",
    version: release.tag_name,
    url: asset.browser_download_url,
    archive: true,
    executableName: process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
    archiveExecutableHint: process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
  };
};

/**
 * URL of the generic yt-dlp zipapp (the cross-platform python launcher).
 * Used as a fast-start alternative to the PyInstaller standalone binary on
 * macOS/Linux. Returns null on Windows where the .exe is used directly.
 */
export const getLatestYtDlpZipappUrl = async (): Promise<string | null> => {
  if (process.platform === "win32") return null;
  const release = await getJson<GithubRelease>("https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest");
  const asset = release.assets.find((candidate) => candidate.name === "yt-dlp");
  return asset?.browser_download_url ?? null;
};

export const getLatestToolDownloads = async () => Promise.all([getLatestYtDlpDownload(), getLatestFfmpegDownload()]);
