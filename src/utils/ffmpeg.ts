import fs from "fs";
import path from "path";
import { FFmpegVersion } from "./ffmpeg-version";

declare global {
  interface Window {
    electronAPI: {
      [x: string]: any;
      getAppPath: () => string;
      platform: () => NodeJS.Platform;
      getHomedir: () => string;
      checkFFmpegVersion: (ffmpegPath: string) => Promise<FFmpegVersion>;
    };
  }
}

export const getFfmpegPath = () => {
  const isDev = import.meta.env.DEV;

  const basePath = isDev
    ? path.join(window.electronAPI.getAppPath(), "..", "resources")
    : path.join(window.electronAPI.getAppPath(), "resources");

  const ffmpegPath = (() => {
    switch (window.electronAPI.platform()) {
      case "win32":
        return path.join(basePath, "ffmpeg", "win32", "ffmpeg.exe");
      case "darwin":
        return path.join(basePath, "ffmpeg", "darwin", "ffmpeg");
      case "linux":
        return path.join(basePath, "ffmpeg", "linux", "ffmpeg");
      default:
        throw new Error(
          `Unsupported platform: ${window.electronAPI.platform()}`
        );
    }
  })();

  if (window.electronAPI.platform() !== "win32") {
    try {
      fs.chmodSync(ffmpegPath, "755");
    } catch (error) {
      console.error("Failed to set executable permission for ffmpeg", error);
    }
  }

  return ffmpegPath;
};
