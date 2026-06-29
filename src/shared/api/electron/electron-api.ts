import type { DownloadAudioInput } from "../../../../electron/shared/types";

export const electronApi = () => window.electronAPI;

export const getDefaultOutputDirectory = () => electronApi().getDefaultOutputDirectory();

export const selectOutputDirectory = (currentPath?: string) => electronApi().selectOutputDirectory(currentPath);

export const openPath = (path: string) => electronApi().openPath(path);

export const analyzeUrl = (url: string) => electronApi().analyzeUrl(url);

export const downloadAudio = (input: DownloadAudioInput) => electronApi().downloadAudio(input);

export const cancelDownload = () => electronApi().cancelDownload();

export const getPreferences = () => electronApi().getPreferences();

export const updatePreferences = (preferences: Parameters<ReturnType<typeof electronApi>["updatePreferences"]>[0]) =>
  electronApi().updatePreferences(preferences);

export const getDownloadHistory = () => electronApi().getDownloadHistory();

export const clearDownloadHistory = () => electronApi().clearDownloadHistory();

export const checkToolsStatus = () => electronApi().checkToolsStatus();

export const updateTools = () => electronApi().updateTools();

export const checkForUpdates = () => electronApi().checkForUpdates();

export const installUpdate = () => electronApi().installUpdate();

export const onUpdateStatus = (callback: Parameters<ReturnType<typeof electronApi>["onUpdateStatus"]>[0]) =>
  electronApi().onUpdateStatus(callback);
