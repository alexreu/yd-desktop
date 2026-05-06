import { execFile } from "child_process";
import { promisify } from "util";
import type { UrlAnalysis } from "../../shared/types";
import { getToolPath } from "./tools-service";

const execFileAsync = promisify(execFile);

const parseDuration = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

export const analyzeUrl = async (url: string): Promise<UrlAnalysis> => {
  const ytDlpPath = await getToolPath("yt-dlp");
  if (!ytDlpPath) throw new Error("yt-dlp is not installed. Update tools before analyzing URLs.");

  const { stdout } = await execFileAsync(ytDlpPath, ["--dump-single-json", "--flat-playlist", "--skip-download", url], {
    maxBuffer: 8 * 1024 * 1024,
    timeout: 12_000,
    windowsHide: true,
  });

  const metadata = JSON.parse(stdout) as {
    _type?: string;
    title?: string;
    entries?: unknown[];
    duration?: number;
    thumbnail?: string;
    webpage_url?: string;
  };

  const isPlaylist = metadata._type === "playlist" || Array.isArray(metadata.entries);

  return {
    url: metadata.webpage_url ?? url,
    type: isPlaylist ? "playlist" : metadata.title ? "video" : "unknown",
    title: metadata.title ?? null,
    itemCount: Array.isArray(metadata.entries) ? metadata.entries.length : null,
    durationSeconds: parseDuration(metadata.duration),
    thumbnail: metadata.thumbnail ?? null,
  };
};
