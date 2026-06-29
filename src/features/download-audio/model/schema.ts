import { z } from "zod";

const supportedHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);

const isSupportedYoutubeUrl = (value: string) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && supportedHosts.has(url.hostname);
  } catch {
    return false;
  }
};

export const isPlaylistUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.pathname.includes("/playlist") || Boolean(url.searchParams.get("list"));
  } catch {
    return false;
  }
};

export const downloadAudioSchema = z.object({
  url: z.string().trim().min(1, "Ajoute une URL YouTube").url("URL invalide").refine(isSupportedYoutubeUrl, "Seules les URLs YouTube sont acceptées"),
  format: z.enum(["mp3", "m4a", "wav"]),
  playlistMode: z.enum(["video", "playlist"]),
  outputDirectory: z.string().trim().min(1, "Choisis un dossier de sortie"),
  forceRedownload: z.boolean(),
});

export type DownloadAudioFormValues = z.infer<typeof downloadAudioSchema>;
