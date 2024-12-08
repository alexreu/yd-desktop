import { app } from "@electron/remote";
import { contextBridge, ipcRenderer } from "electron";
import { homedir, platform } from "os";

const electronAPI = {
  getAppPath: () => app.getAppPath(),
  platform: () => platform(),
  getHomedir: () => homedir(),

  checkFFmpegVersion: async (ffmpegPath) => {
    return await ipcRenderer.invoke("check-ffmpeg-version", ffmpegPath);
  },

  updateFFmpeg: async () => {
    return await ipcRenderer.invoke("update-ffmpeg");
  },

  downloadVideo: async (url, format) => {
    return await ipcRenderer.invoke("download-video", { url, format });
  },

  onDownloadProgress: (callback) => {
    ipcRenderer.on("download-progress", (_event, progress) =>
      callback(progress)
    );
  },

  onDownloadComplete: (callback) => {
    ipcRenderer.on("download-complete", (_event, path) => callback(path));
  },

  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  },
};

contextBridge.exposeInMainWorld("electronAPI", electronAPI);
