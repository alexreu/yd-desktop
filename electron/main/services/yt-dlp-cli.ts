// How the app talks to yt-dlp: the arguments it passes and how it reads the output.
// Pure functions only, so they are tested directly by Node.
import { join } from "path";
import type { AudioFormat, DownloadAudioInput } from "../../shared/types";

const DONE_MARKER = "[yd-done]";

type YtDlpPaths = {
  ffmpeg: string;
  /** Working files live here, so a conversion never deletes a track already in the output folder. */
  temporary: string;
  /** Any Node-compatible executable. YouTube needs one to unlock all its formats. */
  jsRuntime: string;
};

// M4A exists as is on YouTube: taking it directly avoids a slow and lossy conversion
// from Opus. The other formats always need a conversion, so they start from the best track.
// Stereo is preferred: a surround track makes a WAV three times larger for no benefit.
const STEREO = "bestaudio[audio_channels<=?2]";

const formatSelector = (format: AudioFormat) =>
  `${format === "m4a" ? `${STEREO}[ext=m4a]/` : ""}${STEREO}/bestaudio/best`;

export const buildYtDlpArgs = (
  { url, format, outputDirectory, playlistMode, forceRedownload }: DownloadAudioInput,
  { ffmpeg, temporary, jsRuntime }: YtDlpPaths,
): string[] => [
  "--newline",
  "--no-update",
  "--js-runtimes",
  `node:${jsRuntime}`,
  // Printed once per finished track. --print silences the rest unless told otherwise.
  "--no-quiet",
  "--print",
  `after_move:${DONE_MARKER} %(id)s`,
  "-f",
  formatSelector(format),
  "--concurrent-fragments",
  "5",
  // The download archive records what has already been fetched into this folder
  // so re-runs skip duplicates. Force mode ignores it and overwrites instead.
  ...(forceRedownload
    ? ["--force-overwrites"]
    : ["--download-archive", join(outputDirectory, ".yd-config", "archive.txt")]),
  "--ignore-errors",
  "--extract-audio",
  "--audio-quality",
  "0",
  "--ffmpeg-location",
  ffmpeg,
  "--audio-format",
  format,
  "--paths",
  `home:${outputDirectory}`,
  "--paths",
  `temp:${temporary}`,
  "--output",
  "%(title).200B.%(ext)s",
  playlistMode === "video" ? "--no-playlist" : "--yes-playlist",
  url,
];

export type RunSummary = {
  downloadedCount: number;
  skippedCount: number;
  errors: string[];
  playlistIndex: number | null;
  playlistCount: number | null;
};

export const emptySummary: RunSummary = {
  downloadedCount: 0,
  skippedCount: 0,
  errors: [],
  playlistIndex: null,
  playlistCount: null,
};

export const readLine = (summary: RunSummary, line: string): RunSummary => {
  if (line.startsWith(DONE_MARKER)) return { ...summary, downloadedCount: summary.downloadedCount + 1 };
  if (line.startsWith("ERROR:")) return { ...summary, errors: [...summary.errors, line] };
  if (line.includes("has already been recorded in the archive")) {
    return { ...summary, skippedCount: summary.skippedCount + 1 };
  }

  const playlist = line.match(/Downloading (?:item|video) (\d+) of (\d+)/i);
  return playlist ? { ...summary, playlistIndex: Number(playlist[1]), playlistCount: Number(playlist[2]) } : summary;
};

export const readPercent = (line: string): number | null => {
  const percent = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
  return percent ? Number(percent[1]) : null;
};

// Ordered: the first match wins, so precise causes come before generic ones.
const ERROR_MESSAGES: ReadonlyArray<readonly [RegExp, string]> = [
  [/not a bot/i, "YouTube demande de prouver que tu n'es pas un robot. Réessaie plus tard ou depuis une autre connexion."],
  [/confirm your age|age-restricted/i, "Vidéo réservée aux adultes : YouTube exige d'être connecté."],
  [/private video/i, "Cette vidéo est privée."],
  [/members-only|join this channel/i, "Vidéo réservée aux membres de la chaîne."],
  [/available in your country|geo.?restrict/i, "Cette vidéo n'est pas disponible dans ton pays."],
  [/copyright/i, "Vidéo bloquée pour des raisons de droits d'auteur."],
  [/premieres in|live event will begin/i, "Cette vidéo n'est pas encore diffusée."],
  [/playlist does not exist/i, "Cette playlist n'existe pas ou est privée."],
  [/video (?:is )?(?:unavailable|not available)|has been removed|no longer available/i, "Cette vidéo n'est pas disponible."],
  [/HTTP Error 403/i, "YouTube a refusé le téléchargement. Réessaie, puis mets à jour les outils si ça continue."],
  [/HTTP Error 429/i, "Trop de demandes envoyées à YouTube. Réessaie dans quelques minutes."],
  [/no space left/i, "Il n'y a plus assez d'espace sur le disque."],
  [/permission denied|read-only file system/i, "Impossible d'écrire dans le dossier choisi."],
  [/resolve|getaddrinfo|timed out|connection|network/i, "Connexion à YouTube impossible. Vérifie ta connexion internet."],
  [/postprocessing|ffmpeg|ffprobe/i, "La conversion audio a échoué."],
];

const stripPrefix = (error: string) => error.replace(/^ERROR:\s*/, "").replace(/^\[[^\]]+\]\s*(?:[\w-]+:\s*)?/, "");

export const describeError = (error: string): string =>
  ERROR_MESSAGES.find(([pattern]) => pattern.test(error))?.[1] ?? stripPrefix(error);
