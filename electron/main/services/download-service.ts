import { mkdir, rm } from "fs/promises";
import { join } from "path";
import { createInterface } from "readline";
import { spawn, type ChildProcess } from "child_process";
import type { DownloadAudioInput, DownloadProgress, DownloadResult } from "../../shared/types";
import { getToolPath, getYtDlpInvocation } from "./tools-service";
import { buildYtDlpArgs, describeError, emptySummary, readLine, readPercent } from "./yt-dlp-cli";

let activeChild: ChildProcess | null = null;
let activeDownloadCancelled = false;

export const downloadAudio = async (
  input: DownloadAudioInput,
  onProgress: (progress: DownloadProgress) => void,
): Promise<DownloadResult> => {
  if (activeChild) {
    throw new Error("Un téléchargement est déjà en cours.");
  }

  const invocation = await getYtDlpInvocation();
  const ffmpeg = await getToolPath("ffmpeg");

  if (!invocation) throw new Error("yt-dlp n'est pas installé. Mets à jour les outils avant de télécharger.");
  if (!ffmpeg) throw new Error("FFmpeg n'est pas installé. Mets à jour les outils avant de télécharger.");

  const temporary = join(input.outputDirectory, ".yd-config", "tmp");
  await mkdir(temporary, { recursive: true }).catch(() => {
    throw new Error("Dossier de sortie inaccessible. Vérifie qu'il existe et que tu peux y écrire.");
  });

  const args = [...invocation.baseArgs, ...buildYtDlpArgs(input, { ffmpeg, temporary, jsRuntime: process.execPath })];

  return new Promise((resolve, reject) => {
    const child = spawn(invocation.command, args, {
      cwd: input.outputDirectory,
      windowsHide: true,
      shell: false,
      env: {
        ...process.env,
        // Lets yt-dlp use this very Electron binary as its Node runtime.
        ELECTRON_RUN_AS_NODE: "1",
        PYTHONIOENCODING: "utf-8",
      },
    });

    activeChild = child;
    activeDownloadCancelled = false;

    let summary = emptySummary;

    const handleLine = (line: string) => {
      summary = readLine(summary, line);
      const percent = readPercent(line);
      if (percent !== null) {
        const { playlistIndex, playlistCount } = summary;
        onProgress({ percent, line, playlistIndex, playlistCount });
      }
    };

    createInterface({ input: child.stdout }).on("line", handleLine);
    createInterface({ input: child.stderr }).on("line", handleLine);

    child.on("error", (error) => {
      activeChild = null;
      reject(error);
    });
    child.on("close", async (code) => {
      // Best effort: whatever is left comes from a cancelled or failed track. Done before
      // releasing activeChild, so the next download never sees its folder disappear.
      await rm(temporary, { recursive: true, force: true }).catch(() => undefined);
      activeChild = null;
      if (activeDownloadCancelled) {
        activeDownloadCancelled = false;
        reject(new Error("Download cancelled by user"));
        return;
      }

      const { downloadedCount, skippedCount, errors } = summary;
      const failureReason = errors.length > 0 ? describeError(errors[0]) : null;

      // With --ignore-errors yt-dlp exits non-zero when any single item failed,
      // even if others succeeded. Only fail when nothing was done.
      if (code === 0 || downloadedCount > 0 || skippedCount > 0) {
        resolve({
          outputDirectory: input.outputDirectory,
          downloadedCount,
          skippedCount,
          failedCount: errors.length,
          failureReason,
        });
        return;
      }
      reject(new Error(failureReason ?? `Le téléchargement a échoué (code ${code ?? "inconnu"}).`));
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
