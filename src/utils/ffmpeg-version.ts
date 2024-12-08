import { getFfmpegPath } from "./ffmpeg";

export interface FFmpegVersion {
  current: string;
  latest: string;
  needsUpdate: boolean;
}

export const checkFFmpegVersion = async (): Promise<FFmpegVersion> => {
  try {
    const ffmpegPath = getFfmpegPath();
    return await window.electronAPI.checkFFmpegVersion(ffmpegPath);
  } catch (error) {
    console.error("Error checking FFmpeg version:", error);
    throw error;
  }
};
