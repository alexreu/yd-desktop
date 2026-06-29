import { mkdir } from "fs/promises";
import { join } from "path";
import { spawn, type ChildProcess } from "child_process";
import type { DownloadAudioInput, DownloadProgress, DownloadResult } from "../../shared/types";
import { getToolPath, getYtDlpInvocation } from "./tools-service";

let activeChild: ChildProcess | null = null;
let activeDownloadCancelled = false;

const buildYtDlpArgs = ({ url, format, outputDirectory, playlistMode }: DownloadAudioInput, ffmpegPath: string) => {
  const configDirectory = join(outputDirectory, ".yd-config");
  const archivePath = join(configDirectory, "archive.txt");

  const playlistArgs = playlistMode === "video" ? ["--no-playlist"] : ["--yes-playlist"];

  return [
    "--newline",
    "--no-warnings",
    "--no-update",
    // Grab only the audio stream and parallelize fragments for faster downloads.
    "-f",
    "bestaudio/best",
    "--concurrent-fragments",
    "5",
    "--download-archive",
    archivePath,
    "--mark-watched",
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

const parseProgress = (line: string): DownloadProgress | null => {
  const match = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
  if (!match) return null;
  return { percent: Number.parseFloat(match[1]), line };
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

    const handleOutput = (chunk: Buffer) => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        const progress = parseProgress(line);
        if (progress) onProgress(progress);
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
      if (code === 0) {
        resolve({ outputDirectory: input.outputDirectory });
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
