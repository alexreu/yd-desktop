import { z } from "zod";
import { AUDIO_FORMATS, type DownloadAudioInput } from "../../shared/types";

const youtubeHosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);

const isYoutubeUrl = (value: string) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && youtubeHosts.has(url.hostname);
  } catch {
    return false;
  }
};

const downloadAudioInputSchema = z.object({
  url: z.string().trim().url().refine(isYoutubeUrl, "Only YouTube URLs are supported"),
  format: z.enum(AUDIO_FORMATS),
  outputDirectory: z.string().trim().min(1),
  playlistMode: z.enum(["video", "playlist"]),
  forceRedownload: z.boolean().default(false),
  title: z.string().trim().nullable().optional(),
});

export const parseDownloadAudioInput = (value: unknown): DownloadAudioInput =>
  downloadAudioInputSchema.parse(value);
