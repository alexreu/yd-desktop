import { mkdir } from "fs/promises";
import { join } from "path";
import { spawn, type ChildProcess } from "child_process";
import type { DownloadAudioInput, DownloadProgress, DownloadResult } from "../../shared/types";
import { getToolPath, getYtDlpInvocation } from "./tools-service";

let activeChild: ChildProcess | null = null;
let activeDownloadCancelled = false;

const buildYtDlpArgs = (
  { url, format, outputDirectory, playlistMode, forceRedownload }: DownloadAudioInput,
  ffmpegPath: string,
) => {
  const configDirectory = join(outputDirectory, ".yd-config");
  const archivePath = join(configDirectory, "archive.txt");

  const playlistArgs = playlistMode === "video" ? ["--no-playlist"] : ["--yes-playlist"];

  // The download archive records what has already been fetched into this folder
  // so re-runs skip duplicates. Force mode ignores it and overwrites instead.
  const archiveArgs = forceRedownload
    ? ["--force-overwrites"]
    : ["--download-archive", archivePath];

  return [
    "--newline",
    "--no-warnings",
    "--no-update",
    // Grab only the audio stream and parallelize fragments for faster downloads.
    "-f",
    "bestaudio/best",
    "--concurrent-fragments",
    "5",
    ...archiveArgs,
    "--ignore-errors",
    "--extract-audio",
    "--audio-quality",
    "0",
    "--ffmpeg-location",
    ffmpegPath,
    "--audio-format",
    format,
    "--paths",
    outputDirectory,
    "--output",
    "%(title).200B.%(ext)s",
    ...playlistArgs,
    url,
  ];
};

type ParsedLine = {
  progress: DownloadProgress | null;
  downloaded: boolean;
  skipped: boolean;
  playlistIndex: number | null;
  playlistCount: number | null;
};

const parseLine = (line: string): ParsedLine => {
  const result: ParsedLine = { progress: null, downloaded: false, skipped: false, playlistIndex: null, playlistCount: null };

  const playlistMatch = line.match(/Downloading (?:item|video) (\d+) of (\d+)/i);
  if (playlistMatch) {
    result.playlistIndex = Number.parseInt(playlistMatch[1], 10);
    result.playlistCount = Number.parseInt(playlistMatch[2], 10);
  }

  if (/has already been recorded in the archive|has already been downloaded/i.test(line)) {
    result.skipped = true;
  }

  if (/^\[ExtractAudio\] Destination:/.test(line)) {
    result.downloaded = true;
  }

  const percentMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
  if (percentMatch) {
    result.progress = { percent: Number.parseFloat(percentMatch[1]), line };
  }

  return result;
};

export const downloadAudio = async (
  input: DownloadAudioInput,
  onProgress: (progress: DownloadProgress) => void,
): Promise<DownloadResult> => {
  if (activeChild) {
    throw new Error("A download is already running.");
  }

  const invocation = await getYtDlpInvocation();
  const ffmpegPath = await getToolPath("ffmpeg");

  if (!invocation) throw new Error("yt-dlp is not installed. Update tools before downloading.");
  if (!ffmpegPath) throw new Error("FFmpeg is not installed. Update tools before downloading.");

  await mkdir(join(input.outputDirectory, ".yd-config"), { recursive: true });

  const args = [...invocation.baseArgs, ...buildYtDlpArgs(input, ffmpegPath)];

  return new Promise((resolve, reject) => {
    const child = spawn(invocation.command, args, {
      cwd: input.outputDirectory,
      windowsHide: true,
      shell: false,
    });

    activeChild = child;
    activeDownloadCancelled = false;

    let downloadedCount = 0;
    let skippedCount = 0;
    let playlistIndex: number | null = null;
    let playlistCount: number | null = null;

    const handleOutput = (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        const parsed = parseLine(line);
        if (parsed.downloaded) downloadedCount += 1;
        if (parsed.skipped) skippedCount += 1;
        if (parsed.playlistIndex !== null) playlistIndex = parsed.playlistIndex;
        if (parsed.playlistCount !== null) playlistCount = parsed.playlistCount;
        if (parsed.progress) onProgress({ ...parsed.progress, playlistIndex, playlistCount });
      }
    };

    child.stdout?.on("data", handleOutput);
    child.stderr?.on("data", handleOutput);
    child.on("error", (error) => {
      activeChild = null;
      reject(error);
    });
    child.on("close", (code) => {
      activeChild = null;
      if (activeDownloadCancelled) {
        activeDownloadCancelled = false;
        reject(new Error("Download cancelled by user"));
        return;
      }
      // With --ignore-errors yt-dlp exits non-zero when any single item failed,
      // even if others succeeded. Treat the run as successful when at least one
      // item was downloaded or already present; only fail when nothing was done.
      if (code === 0 || downloadedCount > 0 || skippedCount > 0) {
        resolve({ outputDirectory: input.outputDirectory, downloadedCount, skippedCount });
        return;
      }
      reject(new Error(`Download failed with code ${code ?? "unknown"}`));
    });
  });
};

export const cancelDownload = () => {
  if (!activeChild) return { cancelled: false };

  activeDownloadCancelled = true;
  if (process.platform === "win32" && activeChild.pid) {
    spawn("taskkill", ["/pid", String(activeChild.pid), "/T", "/F"], { windowsHide: true });
    return { cancelled: true };
  }

  activeChild.kill("SIGTERM");
  return { cancelled: true };
};
