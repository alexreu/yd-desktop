import { contextBridge, ipcRenderer } from "electron";
import { ipcChannels } from "../shared/channels";
import type {
  AppUpdateState,
  CancelDownloadResult,
  DownloadAudioInput,
  DownloadHistoryItem,
  DownloadProgress,
  DownloadResult,
  ElectronApi,
  ToolsStatus,
  UpdateToolsResult,
  UrlAnalysis,
  UserPreferences,
} from "../shared/types";

const on = <T>(channel: string, callback: (payload: T) => void) => {
  const listener = (_event: Electron.IpcRendererEvent, payload: T) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

const electronApi: ElectronApi = {
  selectOutputDirectory: (currentPath?: string) => ipcRenderer.invoke(ipcChannels.selectOutputDirectory, currentPath) as Promise<string | null>,
  getDefaultOutputDirectory: () => ipcRenderer.invoke(ipcChannels.getDefaultOutputDirectory) as Promise<string>,
  openPath: (path: string) => ipcRenderer.invoke(ipcChannels.openPath, path) as Promise<string>,
  analyzeUrl: (url: string) => ipcRenderer.invoke(ipcChannels.analyzeUrl, url) as Promise<UrlAnalysis>,
  downloadAudio: (input: DownloadAudioInput) => ipcRenderer.invoke(ipcChannels.downloadAudio, input) as Promise<DownloadResult>,
  cancelDownload: () => ipcRenderer.invoke(ipcChannels.cancelDownload) as Promise<CancelDownloadResult>,
  getPreferences: () => ipcRenderer.invoke(ipcChannels.getPreferences) as Promise<UserPreferences>,
  updatePreferences: (preferences: Partial<UserPreferences>) => ipcRenderer.invoke(ipcChannels.updatePreferences, preferences) as Promise<UserPreferences>,
  getDownloadHistory: () => ipcRenderer.invoke(ipcChannels.getDownloadHistory) as Promise<DownloadHistoryItem[]>,
  clearDownloadHistory: () => ipcRenderer.invoke(ipcChannels.clearDownloadHistory) as Promise<DownloadHistoryItem[]>,
  checkToolsStatus: () => ipcRenderer.invoke(ipcChannels.checkToolsStatus) as Promise<ToolsStatus>,
  updateTools: () => ipcRenderer.invoke(ipcChannels.updateTools) as Promise<UpdateToolsResult>,
  checkForUpdates: () => ipcRenderer.invoke(ipcChannels.checkForUpdates) as Promise<void>,
  installUpdate: () => ipcRenderer.invoke(ipcChannels.installUpdate) as Promise<void>,
  onDownloadProgress: (callback: (progress: DownloadProgress) => void) => on(ipcChannels.downloadProgress, callback),
  onDownloadComplete: (callback: (result: DownloadResult) => void) => on(ipcChannels.downloadComplete, callback),
  onDownloadError: (callback: (message: string) => void) => on(ipcChannels.downloadError, callback),
  onUpdateStatus: (callback: (state: AppUpdateState) => void) => on(ipcChannels.updateStatus, callback),
};

contextBridge.exposeInMainWorld("electronAPI", electronApi);
