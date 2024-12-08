const path = require("path");
const os = require("os");
const fs = require("fs");

const getFfmpegPath = () => {
  const isDev = process.env.NODE_ENV !== "production";
  const basePath = isDev
    ? path.join(__dirname, "..", "..", "resources")
    : path.join(process.resourcesPath);

  const ffmpegPath = (() => {
    switch (process.platform) {
      case "win32":
        return path.join(basePath, "ffmpeg", "win32", "ffmpeg.exe");
      case "darwin":
        return path.join(basePath, "ffmpeg", "darwin", "ffmpeg");
      case "linux":
        return path.join(basePath, "ffmpeg", "linux", "ffmpeg");
      default:
        throw new Error(`Unsupported platform: ${process.platform}`);
    }
  })();

  if (process.platform !== "win32") {
    try {
      fs.chmodSync(ffmpegPath, "755");
    } catch (error) {
      console.error("Failed to set executable permission for ffmpeg", error);
    }
  }

  return ffmpegPath;
};

module.exports = { getFfmpegPath };
