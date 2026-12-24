export const AUDIO_FORMATS = ["mp3", "m4a", "wav"] as const;

export type AudioFormat = (typeof AUDIO_FORMATS)[number];

export type DownloadAudioInput = {
  url: string;
  format: AudioFormat;
  outputDirectory: string;
  playlistMode: PlaylistMode;
  forceRedownload: boolean;
  title?: string | null;
};

export type PlaylistMode = "video" | "playlist";

export type DownloadProgress = {
  percent: number;
  line?: string;
  playlistIndex?: number | null;
  playlistCount?: number | null;
};

export type DownloadResult = {
  outputDirectory: string;
  downloadedCount: number;
  skippedCount: number;
  failedCount: number;
  failureReason: string | null;
};

export type CancelDownloadResult = {
  cancelled: boolean;
};

export type ToolName = "yt-dlp" | "ffmpeg";

export type ToolStatus = {
  name: ToolName;
  bundledVersion: string | null;
  activeVersion: string | null;
  latestVersion: string | null;
  needsUpdate: boolean;
  path: string | null;
};

export type ToolsStatus = {
  tools: ToolStatus[];
};

export type UpdateToolsResult = {
  updated: ToolStatus[];
};

export type UrlAnalysis = {
  url: string;
  type: "video" | "playlist" | "unknown";
  title: string | null;
  itemCount: number | null;
  durationSeconds: number | null;
  thumbnail: string | null;
};

export type AppUpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "available"; version: string }
  | { status: "not-available" }
  | { status: "downloading"; percent: number; version: string }
  | { status: "downloaded"; version: string }
  | { status: "error"; message: string };

export type UserPreferences = {
  outputDirectory: string;
  format: AudioFormat;
  playlistMode: PlaylistMode;
  notificationsEnabled: boolean;
};

export type DownloadHistoryItem = {
  id: string;
  url: string;
  title: string | null;
  format: AudioFormat;
  playlistMode: PlaylistMode;
  outputDirectory: string;
  status: "completed" | "cancelled" | "failed";
  createdAt: string;
  errorMessage?: string;
};

export type ElectronApi = {
  selectOutputDirectory: (currentPath?: string) => Promise<string | null>;
  getDefaultOutputDirectory: () => Promise<string>;
  openPath: (path: string) => Promise<string>;
  analyzeUrl: (url: string) => Promise<UrlAnalysis>;
  downloadAudio: (input: DownloadAudioInput) => Promise<DownloadResult>;
  cancelDownload: () => Promise<CancelDownloadResult>;
  getPreferences: () => Promise<UserPreferences>;
  updatePreferences: (preferences: Partial<UserPreferences>) => Promise<UserPreferences>;
  getDownloadHistory: () => Promise<DownloadHistoryItem[]>;
  clearDownloadHistory: () => Promise<DownloadHistoryItem[]>;
  checkToolsStatus: () => Promise<ToolsStatus>;
  updateTools: () => Promise<UpdateToolsResult>;
  checkForUpdates: () => Promise<void>;
  installUpdate: () => Promise<void>;
  onDownloadProgress: (callback: (progress: DownloadProgress) => void) => () => void;
  onDownloadComplete: (callback: (result: DownloadResult) => void) => () => void;
  onDownloadError: (callback: (message: string) => void) => () => void;
  onUpdateStatus: (callback: (state: AppUpdateState) => void) => () => void;
};
