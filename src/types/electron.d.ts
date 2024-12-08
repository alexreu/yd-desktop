export interface FFmpegVersion {
  current: string;
  latest: string;
  needsUpdate: boolean;
}

export interface IElectronAPI {
  // System info
  getAppPath: () => string;
  platform: () => NodeJS.Platform;
  getHomedir: () => string;

  // FFmpeg operations
  checkFFmpegVersion: (ffmpegPath: string) => Promise<FFmpegVersion>;
  updateFFmpeg: () => Promise<boolean>;

  // Download operations
  downloadVideo: (url: string, format: string) => Promise<string>;
  onDownloadProgress: (callback: (progress: number) => void) => void;
  onDownloadComplete: (callback: (path: string) => void) => void;
  removeAllListeners: (channel: string) => void;
}

declare global {
  interface Window {
    electronAPI: IElectronAPI;
  }
}

export {};
